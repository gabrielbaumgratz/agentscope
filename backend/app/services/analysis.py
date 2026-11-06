"""`analyze_trace` job: runs after a trace finishes (detection + evaluations)."""
import logging

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..db import session_factory, utcnow
from ..models import Issue, Span, Trace
from ..queue import job
from .detection import Baseline, detect
from .evals import run_rules

log = logging.getLogger("agentscope.analysis")


@job("analyze_trace")
def analyze_trace_job(payload: dict) -> None:
    with session_factory()() as db:
        trace = db.get(Trace, payload["trace_pk"])
        if trace is None or trace.status == "running":
            return
        analyze(db, trace)
        trace.analyzed_at = utcnow()
        db.commit()


def build_baseline(db: Session, trace: Trace, limit: int = 200) -> Baseline:
    """Recent finished traces of the same agent (fallback: whole project), excluding this one."""

    def rows(same_name: bool):
        q = select(Trace.duration_ms, Trace.input_tokens + Trace.output_tokens, Trace.cost_usd).where(
            Trace.project_id == trace.project_id, Trace.id != trace.id, Trace.status != "running",
        )
        if same_name:
            q = q.where(Trace.name == trace.name)
        return db.execute(q.order_by(Trace.started_at.desc()).limit(limit)).all()

    data = rows(True)
    if len(data) < get_settings().anomaly_min_samples:
        data = rows(False)
    return Baseline.from_rows([tuple(r) for r in data])


def analyze(db: Session, trace: Trace) -> None:
    cfg = get_settings()
    spans = db.scalars(select(Span).where(Span.trace_pk == trace.id)).all()
    findings = detect(trace, list(spans), cfg, build_baseline(db, trace))

    existing = {(i.type, i.fingerprint): i for i in db.scalars(
        select(Issue).where(Issue.trace_pk == trace.id))}
    seen = set()
    for f in findings:
        key = (f.type, f.fingerprint)
        seen.add(key)
        row = existing.get(key)
        if row is None:
            db.add(Issue(
                project_id=trace.project_id, trace_pk=trace.id, type=f.type, severity=f.severity,
                fingerprint=f.fingerprint, message=f.message, span_ids=f.span_ids, details=f.details,
            ))
        else:  # keep the human-set status
            row.severity, row.message, row.span_ids, row.details = (
                f.severity, f.message, f.span_ids, f.details)
    for key, row in existing.items():
        if key not in seen:
            db.delete(row)
    db.flush()
    trace.issue_count = sum(1 for k, r in existing.items() if k in seen and r.status == "open") + sum(
        1 for f in findings if (f.type, f.fingerprint) not in existing)
    run_rules(db, trace)
