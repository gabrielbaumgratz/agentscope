from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, selectinload

from ..db import get_db
from ..deps import Access, editor, viewer
from ..models import EvalResult, Issue, Trace
from ..schemas import EvalResultOut, IssueOut, SpanOut, TraceDetail, TracePage, TraceSummary

router = APIRouter(prefix="/v1/projects/{project_id}/traces", tags=["traces"])


def get_trace_or_404(db: Session, project_id: int, trace_id: str) -> Trace:
    t = db.scalar(
        select(Trace)
        .where(Trace.project_id == project_id, Trace.trace_id == trace_id)
        .options(
            selectinload(Trace.spans),
            selectinload(Trace.issues),
            selectinload(Trace.eval_results).selectinload(EvalResult.rule),
        )
    )
    if t is None:
        raise HTTPException(404, "Trace not found")
    return t


@router.get("", response_model=TracePage)
def list_traces(
    acc: Access = Depends(viewer),
    db: Session = Depends(get_db),
    status: str | None = None,
    q: str | None = Query(None, max_length=100, description="substring of name / trace id"),
    prompt_version: str | None = None,
    model: str | None = None,
    environment: str | None = None,
    has_issues: bool | None = None,
    min_duration_ms: float | None = None,
    since: datetime | None = None,
    until: datetime | None = None,
    sort: str = Query("started_at", pattern="^(started_at|duration_ms|cost_usd|error_count)$"),
    order: str = Query("desc", pattern="^(asc|desc)$"),
    limit: int = Query(50, ge=1, le=200),
    offset: int = Query(0, ge=0),
):
    conds = [Trace.project_id == acc.project_id]
    if status:
        conds.append(Trace.status == status)
    if q:
        like = f"%{q}%"
        conds.append(or_(Trace.name.ilike(like), Trace.trace_id.ilike(like)))
    if prompt_version:
        conds.append(Trace.prompt_version == prompt_version)
    if model:
        conds.append(Trace.model == model)
    if environment:
        conds.append(Trace.environment == environment)
    if has_issues is not None:
        conds.append(Trace.issue_count > 0 if has_issues else Trace.issue_count == 0)
    if min_duration_ms is not None:
        conds.append(Trace.duration_ms >= min_duration_ms)
    if since:
        conds.append(Trace.started_at >= since)
    if until:
        conds.append(Trace.started_at <= until)
    total = db.scalar(select(func.count()).select_from(Trace).where(*conds)) or 0
    col = getattr(Trace, sort)
    rows = db.scalars(
        select(Trace)
        .where(*conds)
        .order_by(col.desc() if order == "desc" else col.asc(), Trace.id.desc())
        .limit(limit)
        .offset(offset)
    ).all()
    return TracePage(
        items=[TraceSummary.model_validate(r) for r in rows], total=total, limit=limit, offset=offset
    )


@router.get("/{trace_id}", response_model=TraceDetail)
def get_trace(trace_id: str, acc: Access = Depends(viewer), db: Session = Depends(get_db)):
    t = get_trace_or_404(db, acc.project_id, trace_id)
    base = TraceSummary.model_validate(t).model_dump()
    return TraceDetail(
        **base,
        session_id=t.session_id,
        user_ref=t.user_ref,
        meta=t.meta or {},
        input=t.input,
        output=t.output,
        ended_at=t.ended_at,
        spans=[SpanOut.model_validate(s) for s in t.spans],
        issues=[_issue_out(i, t) for i in t.issues],
        evals=[
            EvalResultOut(
                id=e.id, rule_id=e.rule_id, rule_name=e.rule.name if e.rule else None,
                source=e.source, passed=e.passed, score=e.score, detail=e.detail,
                created_at=e.created_at,
            )
            for e in t.eval_results
        ],
    )


def _issue_out(i: Issue, t: Trace) -> IssueOut:
    out = IssueOut.model_validate(i)
    out.trace_id, out.trace_name = t.trace_id, t.name
    return out


@router.delete("/{trace_id}", status_code=204)
def delete_trace(trace_id: str, acc: Access = Depends(editor), db: Session = Depends(get_db)):
    t = get_trace_or_404(db, acc.project_id, trace_id)
    db.delete(t)
    db.commit()
    return Response(status_code=204)
