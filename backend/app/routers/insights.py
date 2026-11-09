"""Issues, metrics, comparison, evaluations and replay endpoints."""
import logging
import uuid
import zlib
from datetime import datetime, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Request, Response
from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import get_db, utcnow
from ..deps import Access, editor, ingest_key, viewer
from ..models import ApiKey, EvalResult, EvalRule, Issue, Trace
from ..schemas import (
    EvalRuleIn,
    EvalRuleOut,
    EvalRunIn,
    FeedbackIn,
    IngestBatch,
    IngestResult,
    IssueOut,
    IssuePatch,
    ReplayIn,
    ReplayOut,
    SpanIn,
    TraceIn,
)
from ..services import metrics as metrics_svc
from ..services.evals import run_rules, validate_config
from ..services.ingest import ingest_batch
from ..services.otlp import otlp_to_batch, protobuf_to_dict
from ..services.pricing import PriceBook
from ..services.replay import (
    apply_system_prompt,
    extract_messages,
    get_provider,
    output_text,
)
from .traces import get_trace_or_404

log = logging.getLogger("agentscope.otlp")
router = APIRouter(tags=["insights"])
P = "/v1/projects/{project_id}"


def window(since: datetime | None, until: datetime | None, hours: int = 24):
    until = until or utcnow()
    since = since or until - timedelta(hours=hours)
    if since >= until:
        raise HTTPException(422, "`since` must be before `until`")
    if until - since > timedelta(days=366):
        raise HTTPException(422, "Window too large (max 366 days)")
    return since, until


# ---- issues ----------------------------------------------------------------
@router.get(f"{P}/issues", response_model=list[IssueOut])
def list_issues(
    acc: Access = Depends(viewer),
    db: Session = Depends(get_db),
    status: str | None = "open",
    type: str | None = None,
    severity: str | None = None,
    limit: int = Query(100, ge=1, le=500),
    offset: int = Query(0, ge=0),
):
    q = (
        select(Issue, Trace.trace_id, Trace.name)
        .join(Trace, Trace.id == Issue.trace_pk)
        .where(Issue.project_id == acc.project_id)
    )
    if status:
        q = q.where(Issue.status == status)
    if type:
        q = q.where(Issue.type == type)
    if severity:
        q = q.where(Issue.severity == severity)
    rank = {"critical": 0, "high": 1, "medium": 2, "low": 3}
    rows = db.execute(q.order_by(Issue.created_at.desc()).limit(limit).offset(offset)).all()
    out = []
    for i, tid, tname in rows:
        o = IssueOut.model_validate(i)
        o.trace_id, o.trace_name = tid, tname
        out.append(o)
    return sorted(out, key=lambda o: rank.get(o.severity, 9))  # stable: newest first per severity


@router.get(f"{P}/issues/summary")
def issues_summary(acc: Access = Depends(viewer), db: Session = Depends(get_db)):
    rows = db.execute(
        select(Issue.type, Issue.severity, func.count()).where(
            Issue.project_id == acc.project_id, Issue.status == "open"
        ).group_by(Issue.type, Issue.severity)
    ).all()
    return [{"type": t, "severity": s, "count": c} for t, s, c in rows]


@router.patch(f"{P}/issues/{{issue_id}}", response_model=IssueOut)
def patch_issue(issue_id: int, body: IssuePatch, acc: Access = Depends(editor),
                db: Session = Depends(get_db)):
    issue = db.get(Issue, issue_id)
    if issue is None or issue.project_id != acc.project_id:
        raise HTTPException(404, "Issue not found")
    issue.status = body.status
    trace = db.get(Trace, issue.trace_pk)
    db.flush()
    trace.issue_count = db.scalar(
        select(func.count()).select_from(Issue).where(
            Issue.trace_pk == trace.id, Issue.status == "open")) or 0
    db.commit()
    out = IssueOut.model_validate(issue)
    out.trace_id, out.trace_name = trace.trace_id, trace.name
    return out


# ---- metrics & comparison --------------------------------------------------
@router.get(f"{P}/metrics")
def get_metrics(
    acc: Access = Depends(viewer), db: Session = Depends(get_db),
    since: datetime | None = None, until: datetime | None = None,
    environment: str | None = None,
):
    s, u = window(since, until)
    return metrics_svc.dashboard(db, acc.project_id, s, u, environment)


@router.get(f"{P}/compare")
def compare(
    acc: Access = Depends(viewer), db: Session = Depends(get_db),
    group_by: Literal["prompt_version", "model"] = "prompt_version",
    a: str | None = None, b: str | None = None,
    since: datetime | None = None, until: datetime | None = None,
    environment: str | None = None,
):
    s, u = window(since, until, hours=24 * 30)
    groups = metrics_svc.compare(db, acc.project_id, group_by, s, u, environment)
    by_key = {g["key"]: g for g in groups}
    result: dict = {"group_by": group_by, "groups": groups, "diff": None}
    if a and b:
        if a not in by_key or b not in by_key:
            raise HTTPException(404, "Version not found in the selected window")
        result["diff"] = {"a": a, "b": b, "metrics": metrics_svc.diff(by_key[a], by_key[b])}
    return result


# ---- evaluations -----------------------------------------------------------
@router.get(f"{P}/evals/rules", response_model=list[EvalRuleOut])
def list_rules(acc: Access = Depends(viewer), db: Session = Depends(get_db)):
    return db.scalars(select(EvalRule).where(EvalRule.project_id == acc.project_id)
                      .order_by(EvalRule.id)).all()


@router.post(f"{P}/evals/rules", response_model=EvalRuleOut, status_code=201)
def create_rule(body: EvalRuleIn, acc: Access = Depends(editor), db: Session = Depends(get_db)):
    try:
        validate_config(body.kind, body.config)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    rule = EvalRule(project_id=acc.project_id, **body.model_dump())
    db.add(rule)
    db.commit()
    return rule


@router.put(f"{P}/evals/rules/{{rule_id}}", response_model=EvalRuleOut)
def update_rule(rule_id: int, body: EvalRuleIn, acc: Access = Depends(editor),
                db: Session = Depends(get_db)):
    rule = db.get(EvalRule, rule_id)
    if rule is None or rule.project_id != acc.project_id:
        raise HTTPException(404, "Rule not found")
    try:
        validate_config(body.kind, body.config)
    except ValueError as e:
        raise HTTPException(422, str(e)) from e
    for k, v in body.model_dump().items():
        setattr(rule, k, v)
    db.commit()
    return rule


@router.delete(f"{P}/evals/rules/{{rule_id}}", status_code=204)
def delete_rule(rule_id: int, acc: Access = Depends(editor), db: Session = Depends(get_db)):
    rule = db.get(EvalRule, rule_id)
    if rule is None or rule.project_id != acc.project_id:
        raise HTTPException(404, "Rule not found")
    db.query(EvalResult).filter(EvalResult.rule_id == rule_id).delete()
    db.delete(rule)
    db.commit()
    return Response(status_code=204)


@router.post(f"{P}/evals/run")
def run_evals(body: EvalRunIn, acc: Access = Depends(editor), db: Session = Depends(get_db)):
    """Backfill: (re)evaluate existing traces against the current rules."""
    q = select(Trace).where(Trace.project_id == acc.project_id, Trace.status != "running")
    if body.trace_ids:
        q = q.where(Trace.trace_id.in_(body.trace_ids))
    traces = db.scalars(q.order_by(Trace.started_at.desc()).limit(body.limit)).all()
    rules = 0
    for t in traces:
        rules = run_rules(db, t)
    db.commit()
    return {"traces_evaluated": len(traces), "rules": rules}


@router.get(f"{P}/evals/summary")
def evals_summary(
    acc: Access = Depends(viewer), db: Session = Depends(get_db),
    since: datetime | None = None, until: datetime | None = None,
):
    s, u = window(since, until, hours=24 * 7)
    rows = db.execute(
        select(
            EvalRule.id, EvalRule.name, EvalRule.kind, func.count(EvalResult.id),
            func.sum(case((EvalResult.passed.is_(True), 1), else_=0)), func.avg(EvalResult.score),
        )
        .join(EvalResult, EvalResult.rule_id == EvalRule.id)
        .join(Trace, Trace.id == EvalResult.trace_pk)
        .where(EvalRule.project_id == acc.project_id, Trace.started_at >= s, Trace.started_at < u)
        .group_by(EvalRule.id, EvalRule.name, EvalRule.kind)
    ).all()
    return [
        {"rule_id": i, "name": n, "kind": k, "runs": c, "passed": p or 0,
         "pass_rate": (p or 0) / c if c else None, "avg_score": sc}
        for i, n, k, c, p, sc in rows
    ]


@router.post(f"{P}/traces/{{trace_id}}/feedback")
def feedback(trace_id: str, body: FeedbackIn, acc: Access = Depends(editor),
             db: Session = Depends(get_db)):
    """Human rating (0..1). One per trace; re-posting replaces it."""
    t = get_trace_or_404(db, acc.project_id, trace_id)
    db.query(EvalResult).filter(
        EvalResult.trace_pk == t.id, EvalResult.source == "human").delete()
    db.add(EvalResult(project_id=t.project_id, trace_pk=t.id, rule_id=None, source="human",
                      passed=body.score >= 0.5, score=body.score, detail=body.comment))
    db.commit()
    return {"ok": True}


# ---- replay ----------------------------------------------------------------
@router.post(f"{P}/traces/{{trace_id}}/replay", response_model=ReplayOut)
def replay(trace_id: str, body: ReplayIn, acc: Access = Depends(editor),
           db: Session = Depends(get_db)):
    """Re-run a recorded LLM call (optionally with another model / system prompt).

    Only LLM spans are replayed; tool calls are never re-executed (side effects)."""
    t = get_trace_or_404(db, acc.project_id, trace_id)
    llm = [s for s in t.spans if s.kind == "llm"]
    span = next((s for s in llm if s.span_id == body.span_id), None) if body.span_id else (
        llm[0] if llm else None)
    if span is None:
        raise HTTPException(404, "No replayable LLM span found")
    model = body.model or span.model or "mock"
    messages = apply_system_prompt(extract_messages(span.input), body.system_prompt)
    res = get_provider().complete(model, messages, body.temperature)
    cost = PriceBook(db, acc.project_id).cost(model, res.input_tokens, res.output_tokens)
    original = span.output
    changed = output_text(original).strip() != res.text.strip()

    saved = None
    if body.save:
        saved = f"replay-{uuid.uuid4().hex[:12]}"
        now = utcnow()
        root_id, call_id = uuid.uuid4().hex[:16], uuid.uuid4().hex[:16]
        end = now + timedelta(milliseconds=res.latency_ms)
        ingest_batch(db, acc.project_id, IngestBatch(
            traces=[TraceIn(
                trace_id=saved, name=f"replay: {t.name}"[:255], environment=t.environment,
                prompt_version=t.prompt_version, tags=["replay"],
                metadata={"replay_of": t.trace_id, "source_span": span.span_id,
                          "system_prompt_override": body.system_prompt is not None},
                input=messages, output=res.text,
            )],
            spans=[
                SpanIn(span_id=root_id, trace_id=saved, name="replay", kind="agent",
                       start_time=now, end_time=end, input=messages, output=res.text),
                SpanIn(span_id=call_id, trace_id=saved, parent_span_id=root_id, name="llm.replay",
                       kind="llm", start_time=now, end_time=end, model=model, input=messages,
                       output=res.text, input_tokens=res.input_tokens,
                       output_tokens=res.output_tokens, cost_usd=cost),
            ],
        ))
    return ReplayOut(
        span_id=span.span_id, original_output=original, new_output=res.text, model=model,
        latency_ms=res.latency_ms, input_tokens=res.input_tokens, output_tokens=res.output_tokens,
        cost_usd=cost, changed=changed, saved_trace_id=saved,
    )


# ---- OTLP ingest -----------------------------------------------------------
@router.post("/v1/otlp/traces", status_code=200)
async def otlp_traces(request: Request, key: ApiKey = Depends(ingest_key),
                      db: Session = Depends(get_db)) -> dict:
    """OTLP/HTTP trace export (protobuf or JSON). Point any OTel exporter here."""
    raw = await request.body()
    limit = get_settings().max_body_bytes
    if request.headers.get("content-encoding") == "gzip":
        # bounded inflate: a tiny gzip must not expand into gigabytes (decompression bomb)
        d = zlib.decompressobj(wbits=31)
        try:
            raw = d.decompress(raw, limit)
        except zlib.error as e:
            raise HTTPException(400, "Invalid gzip body") from e
        if d.unconsumed_tail:
            raise HTTPException(413, "Payload too large")
    ctype = request.headers.get("content-type", "")
    try:
        if "json" in ctype:
            import json

            data = json.loads(raw)
        else:
            data = protobuf_to_dict(raw)
        batch = otlp_to_batch(data)
    except HTTPException:
        raise
    except Exception as e:  # details stay in the log, not in the response
        log.warning("malformed OTLP payload: %s", e)
        raise HTTPException(400, "Malformed OTLP payload") from e
    if len(batch.spans) > get_settings().max_batch_spans * 4:
        raise HTTPException(413, "Batch too large")
    result: IngestResult = ingest_batch(db, key.project_id, batch)
    return {"partialSuccess": {}, "accepted": result.accepted_spans}

