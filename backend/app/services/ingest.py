"""Span/trace ingestion: idempotent upserts + trace aggregate recomputation."""
import hashlib
import json
from collections import Counter
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import utcnow
from ..models import Span, Trace
from ..queue import get_queue
from ..schemas import IngestBatch, IngestResult, SpanIn, TraceIn
from .pricing import PriceBook


def clip(value: Any, limit: int) -> Any:
    """Bound the size of user payloads so one span cannot bloat the database."""
    if value is None:
        return None
    if isinstance(value, str):
        return value if len(value) <= limit else value[:limit] + f"…[truncated {len(value) - limit}]"
    try:
        raw = json.dumps(value, default=str)
    except (TypeError, ValueError):
        return {"_unserializable": str(value)[:limit]}
    if len(raw) <= limit:
        return json.loads(raw)
    return {"_truncated": True, "original_chars": len(raw), "preview": raw[:limit]}


def args_hash(value: Any) -> str:
    raw = json.dumps(value, sort_keys=True, default=str) if value is not None else ""
    return hashlib.md5(raw.encode(), usedforsecurity=False).hexdigest()[:16]


def _apply_span(span: Span, data: SpanIn, prices: PriceBook, limit: int) -> None:
    span.parent_span_id = data.parent_span_id
    span.name = data.name
    span.kind = data.kind
    span.started_at = data.start_time
    # A late "running" event must never regress a finished span.
    if not (data.status == "running" and span.status in ("ok", "error")):
        span.status = data.status
    if data.end_time is not None:
        span.ended_at = data.end_time
    if span.ended_at is not None:
        span.duration_ms = max((span.ended_at - span.started_at).total_seconds() * 1000, 0.0)
    if data.model:
        span.model = data.model
    if data.input is not None:
        span.input = clip(data.input, limit)
    if data.output is not None:
        span.output = clip(data.output, limit)
    if data.error is not None:
        span.error = data.error[:limit]
    tool = data.tool_name or (data.name if data.kind == "tool" else None)
    if tool:
        span.tool_name = tool
        span.args_hash = args_hash(data.input if data.input is not None else span.input)
    if data.input_tokens is not None:
        span.input_tokens = data.input_tokens
    if data.output_tokens is not None:
        span.output_tokens = data.output_tokens
    if data.attributes:
        span.attributes = {**(span.attributes or {}), **clip(data.attributes, limit)}
    if data.cost_usd is not None:
        span.cost_usd = data.cost_usd
    elif span.model and (span.input_tokens or span.output_tokens):
        span.cost_usd = prices.cost(span.model, span.input_tokens, span.output_tokens)


def _apply_trace_meta(trace: Trace, meta: TraceIn, limit: int) -> None:
    for attr in ("name", "environment", "prompt_version", "session_id", "user_ref"):
        v = getattr(meta, attr)
        if v is not None:
            setattr(trace, attr, v)
    if meta.tags:
        trace.tags = sorted(set(trace.tags or []) | set(meta.tags))
    if meta.metadata:
        trace.meta = {**(trace.meta or {}), **clip(meta.metadata, limit)}
    if meta.input is not None:
        trace.input = clip(meta.input, limit)
    if meta.output is not None:
        trace.output = clip(meta.output, limit)


def recompute_trace(trace: Trace, spans: list[Span]) -> None:
    """Derive all trace-level aggregates from its spans."""
    if not spans:
        return
    ids = {s.span_id for s in spans}
    roots = sorted(
        (s for s in spans if not s.parent_span_id or s.parent_span_id not in ids),
        key=lambda s: s.started_at,
    )
    root = roots[0]
    trace.started_at = min(s.started_at for s in spans)
    trace.span_count = len(spans)
    trace.llm_calls = sum(s.kind == "llm" for s in spans)
    trace.tool_calls = sum(s.kind == "tool" for s in spans)
    trace.error_count = sum(s.status == "error" for s in spans)
    trace.input_tokens = sum(s.input_tokens or 0 for s in spans)
    trace.output_tokens = sum(s.output_tokens or 0 for s in spans)
    trace.cost_usd = sum(s.cost_usd or 0.0 for s in spans)

    running = any(s.status == "running" for s in spans) or root.ended_at is None
    if running:
        trace.status, trace.ended_at, trace.duration_ms = "running", None, None
    else:
        trace.status = "error" if root.status == "error" else "ok"
        trace.ended_at = max(s.ended_at for s in spans if s.ended_at)
        trace.duration_ms = max((trace.ended_at - trace.started_at).total_seconds() * 1000, 0.0)

    if not trace.name:
        trace.name = root.name
    if trace.input is None and root.input is not None:
        trace.input = root.input
    if trace.output is None and root.output is not None:
        trace.output = root.output
    models = Counter(s.model for s in spans if s.model and s.kind == "llm")
    if models:
        trace.model = models.most_common(1)[0][0]


def ingest_batch(db: Session, project_id: int, batch: IngestBatch) -> IngestResult:
    cfg = get_settings()
    limit = cfg.max_field_chars
    prices = PriceBook(db, project_id)

    metas = {t.trace_id: t for t in batch.traces}
    trace_ids = list(dict.fromkeys([*metas, *(s.trace_id for s in batch.spans)]))
    traces: dict[str, Trace] = {}
    if trace_ids:
        for t in db.scalars(
            select(Trace).where(Trace.project_id == project_id, Trace.trace_id.in_(trace_ids))
        ):
            traces[t.trace_id] = t

    first_seen: dict[str, datetime] = {}
    for s in batch.spans:
        first_seen[s.trace_id] = min(first_seen.get(s.trace_id, s.start_time), s.start_time)
    for tid in trace_ids:
        if tid not in traces:
            traces[tid] = Trace(
                project_id=project_id, trace_id=tid, started_at=first_seen.get(tid, utcnow())
            )
            db.add(traces[tid])
    db.flush()

    existing: dict[tuple[int, str], Span] = {}
    if trace_ids:
        pks = [t.id for t in traces.values()]
        for sp in db.scalars(select(Span).where(Span.trace_pk.in_(pks))):
            existing[(sp.trace_pk, sp.span_id)] = sp

    for data in batch.spans:
        trace = traces[data.trace_id]
        key = (trace.id, data.span_id)
        span = existing.get(key)
        if span is None:
            span = Span(
                trace_pk=trace.id, project_id=project_id, span_id=data.span_id,
                name=data.name, started_at=data.start_time,
            )
            db.add(span)
            existing[key] = span
        _apply_span(span, data, prices, limit)

    for tid, meta in metas.items():
        _apply_trace_meta(traces[tid], meta, limit)
    db.flush()

    by_trace: dict[int, list[Span]] = {}
    for (pk, _), sp in existing.items():
        by_trace.setdefault(pk, []).append(sp)
    finished: list[int] = []
    for trace in traces.values():
        recompute_trace(trace, by_trace.get(trace.id, []))
        if trace.status != "running":
            finished.append(trace.id)
    db.commit()

    q = get_queue()
    for pk in finished:
        q.enqueue("analyze_trace", {"trace_pk": pk})
    return IngestResult(accepted_spans=len(batch.spans), traces=trace_ids)
