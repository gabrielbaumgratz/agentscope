"""Dashboard aggregations. Done in Python over a bounded window so percentiles behave
identically on SQLite and PostgreSQL. (Scale path: rollup tables / TimescaleDB.)"""
import math
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from ..models import EvalResult, Issue, Span, Trace

MAX_ROWS = 50_000


def percentile(values: list[float], p: float) -> float | None:
    if not values:
        return None
    s = sorted(values)
    k = (len(s) - 1) * p / 100
    lo, hi = math.floor(k), math.ceil(k)
    return s[lo] + (s[hi] - s[lo]) * (k - lo)


def _rows(db: Session, pid: int, since: datetime, until: datetime, environment: str | None):
    q = select(
        Trace.id, Trace.started_at, Trace.status, Trace.duration_ms, Trace.input_tokens,
        Trace.output_tokens, Trace.cost_usd, Trace.issue_count, Trace.model,
        Trace.prompt_version, Trace.llm_calls, Trace.tool_calls,
    ).where(Trace.project_id == pid, Trace.started_at >= since, Trace.started_at < until)
    if environment:
        q = q.where(Trace.environment == environment)
    return db.execute(q.order_by(Trace.started_at.desc()).limit(MAX_ROWS)).all()


def _stats(rows) -> dict[str, Any]:
    done = [r for r in rows if r.status != "running"]
    lat = [r.duration_ms for r in done if r.duration_ms is not None]
    n = len(rows)
    errors = sum(r.status == "error" for r in rows)
    cost = sum(r.cost_usd for r in rows)
    return {
        "traces": n,
        "errors": errors,
        "error_rate": errors / n if n else 0.0,
        "success_rate": (sum(r.status == "ok" for r in rows) / n) if n else 0.0,
        "latency_p50": percentile(lat, 50),
        "latency_p95": percentile(lat, 95),
        "latency_p99": percentile(lat, 99),
        "input_tokens": sum(r.input_tokens for r in rows),
        "output_tokens": sum(r.output_tokens for r in rows),
        "cost_usd": cost,
        "avg_cost_usd": cost / n if n else 0.0,
        "traces_with_issues": sum(r.issue_count > 0 for r in rows),
    }


def eval_pass_rate(db: Session, trace_ids: list[int]) -> float | None:
    if not trace_ids:
        return None
    passed = total = 0
    for i in range(0, len(trace_ids), 500):
        chunk = trace_ids[i : i + 500]
        p, t = db.execute(
            select(func.sum(case((EvalResult.passed.is_(True), 1), else_=0)), func.count())
            .where(EvalResult.trace_pk.in_(chunk))
        ).one()
        passed += p or 0
        total += t or 0
    return passed / total if total else None


def dashboard(db: Session, pid: int, since: datetime, until: datetime, environment: str | None):
    rows = _rows(db, pid, since, until, environment)
    span = until - since
    prev_rows = _rows(db, pid, since - span, since, environment)
    summary = _stats(rows)
    summary["eval_pass_rate"] = eval_pass_rate(db, [r.id for r in rows])
    summary["open_issues"] = db.scalar(
        select(func.count()).select_from(Issue).join(Trace, Trace.id == Issue.trace_pk).where(
            Issue.project_id == pid, Issue.status == "open",
            Trace.started_at >= since, Trace.started_at < until)) or 0
    previous = _stats(prev_rows)

    bucket = timedelta(hours=1) if span <= timedelta(days=3) else timedelta(days=1)
    series = _series(rows, since, until, bucket)

    models = db.execute(
        select(
            Span.model, func.count(), func.sum(Span.input_tokens), func.sum(Span.output_tokens),
            func.sum(Span.cost_usd), func.avg(Span.duration_ms),
            func.sum(case((Span.status == "error", 1), else_=0)),
        ).where(Span.project_id == pid, Span.kind == "llm", Span.model.is_not(None),
                Span.started_at >= since, Span.started_at < until)
        .group_by(Span.model).order_by(func.sum(Span.cost_usd).desc())
    ).all()
    tools = db.execute(
        select(
            Span.tool_name, func.count(), func.avg(Span.duration_ms),
            func.sum(case((Span.status == "error", 1), else_=0)),
        ).where(Span.project_id == pid, Span.tool_name.is_not(None),
                Span.started_at >= since, Span.started_at < until)
        .group_by(Span.tool_name).order_by(func.count().desc()).limit(20)
    ).all()
    return {
        "since": since, "until": until, "bucket_seconds": int(bucket.total_seconds()),
        "summary": summary, "previous": previous, "series": series,
        "models": [
            {"model": m, "calls": c, "input_tokens": it or 0, "output_tokens": ot or 0,
             "cost_usd": co or 0.0, "avg_latency_ms": al, "error_rate": (er or 0) / c}
            for m, c, it, ot, co, al, er in models
        ],
        "tools": [
            {"tool": t, "calls": c, "avg_latency_ms": al, "error_rate": (er or 0) / c}
            for t, c, al, er in tools
        ],
    }


def _series(rows, since: datetime, until: datetime, bucket: timedelta) -> list[dict]:
    def floor(dt: datetime) -> datetime:
        if bucket >= timedelta(days=1):
            return dt.replace(hour=0, minute=0, second=0, microsecond=0)
        return dt.replace(minute=0, second=0, microsecond=0)

    groups: dict[datetime, list] = defaultdict(list)
    for r in rows:
        groups[floor(r.started_at)].append(r)
    out = []
    t = floor(since)
    while t < until:
        g = groups.get(t, [])
        lat = [r.duration_ms for r in g if r.duration_ms is not None]
        out.append({
            "t": t, "traces": len(g), "errors": sum(r.status == "error" for r in g),
            "cost_usd": sum(r.cost_usd for r in g),
            "tokens": sum(r.input_tokens + r.output_tokens for r in g),
            "latency_p50": percentile(lat, 50), "latency_p95": percentile(lat, 95),
        })
        t += bucket
    return out[-500:]


# ---- comparison ----------------------------------------------------------------
LOWER_IS_BETTER = {
    "error_rate": True, "latency_p50": True, "latency_p95": True, "avg_cost_usd": True,
    "avg_tokens": True, "avg_llm_calls": True, "avg_tool_calls": True, "issue_rate": True,
    "eval_pass_rate": False, "success_rate": False,
}


def compare(db: Session, pid: int, group_by: str, since: datetime, until: datetime,
            environment: str | None):
    col = {"prompt_version": "prompt_version", "model": "model"}[group_by]
    rows = [r for r in _rows(db, pid, since, until, environment) if getattr(r, col)]
    groups: dict[str, list] = defaultdict(list)
    for r in rows:
        groups[getattr(r, col)].append(r)
    out = []
    for key, g in groups.items():
        st = _stats(g)
        n = len(g)
        out.append({
            "key": key, "traces": n, "success_rate": st["success_rate"],
            "error_rate": st["error_rate"], "latency_p50": st["latency_p50"],
            "latency_p95": st["latency_p95"], "avg_cost_usd": st["avg_cost_usd"],
            "total_cost_usd": st["cost_usd"],
            "avg_tokens": (st["input_tokens"] + st["output_tokens"]) / n,
            "avg_llm_calls": sum(r.llm_calls for r in g) / n,
            "avg_tool_calls": sum(r.tool_calls for r in g) / n,
            "issue_rate": st["traces_with_issues"] / n,
            "eval_pass_rate": eval_pass_rate(db, [r.id for r in g]),
        })
    out.sort(key=lambda x: -x["traces"])
    return out


def diff(a: dict, b: dict) -> dict[str, dict]:
    res = {}
    for metric, lower_better in LOWER_IS_BETTER.items():
        va, vb = a.get(metric), b.get(metric)
        if va is None or vb is None:
            res[metric] = {"a": va, "b": vb, "delta": None, "delta_pct": None, "better": None}
            continue
        delta = vb - va
        pct = (delta / va * 100) if va else None
        better = None if delta == 0 else ((delta < 0) == lower_better)
        res[metric] = {"a": va, "b": vb, "delta": delta, "delta_pct": pct, "better": better}
    return res
