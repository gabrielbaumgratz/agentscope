"""Behavioural detection over a finished trace. Pure functions: easy to test and tune.

Rules (type -> what it catches):
  tool_loop         same tool + identical arguments called >= N times
  tool_cycle        a short sequence of tool calls (A,B,A,B,A,B...) repeating
  repeated_failure  the same step failing again and again
  tool_error        an isolated step failure
  agent_failure     the trace itself ended in error
  excessive_steps   far more LLM calls than a sane agent needs
  empty_output      trace "succeeded" but returned nothing
  latency_anomaly / token_anomaly / cost_anomaly
                    statistical outliers (z-score) vs. the project's own history
"""
import math
from collections import Counter, defaultdict
from dataclasses import dataclass, field
from typing import Any

from ..config import Settings
from ..models import Span, Trace


@dataclass
class Finding:
    type: str
    severity: str
    message: str
    fingerprint: str = ""
    span_ids: list[str] = field(default_factory=list)
    details: dict[str, Any] = field(default_factory=dict)


@dataclass
class Baseline:
    """Mean / std of the project's recent finished traces."""

    n: int
    stats: dict[str, tuple[float, float]]  # metric -> (mean, std)

    @classmethod
    def from_rows(cls, rows: list[tuple[float, float, float]]) -> "Baseline":
        stats = {}
        for i, key in enumerate(("duration_ms", "tokens", "cost_usd")):
            vals = [r[i] for r in rows if r[i] is not None]
            if len(vals) < 2:
                stats[key] = (0.0, 0.0)
                continue
            mean = sum(vals) / len(vals)
            var = sum((v - mean) ** 2 for v in vals) / (len(vals) - 1)
            stats[key] = (mean, math.sqrt(var))
        return cls(len(rows), stats)


def _is_empty(v: Any) -> bool:
    return v is None or v == "" or v == {} or v == []


def detect(trace: Trace, spans: list[Span], cfg: Settings, baseline: Baseline | None) -> list[Finding]:
    out: list[Finding] = []
    spans = sorted(spans, key=lambda s: s.started_at)
    tools = [s for s in spans if s.kind == "tool" or s.tool_name]
    thr = cfg.loop_threshold

    # --- identical tool calls ------------------------------------------------
    groups: dict[tuple[str, str], list[Span]] = defaultdict(list)
    for s in tools:
        groups[(s.tool_name or s.name, s.args_hash or "")].append(s)
    looped: set[str] = set()
    for (name, h), items in groups.items():
        if len(items) >= thr:
            looped.add(name)
            out.append(Finding(
                "tool_loop", "high" if len(items) >= thr * 2 else "medium",
                f"Tool `{name}` called {len(items)} times with identical arguments",
                fingerprint=f"{name}:{h}", span_ids=[s.span_id for s in items],
                details={"tool": name, "count": len(items)},
            ))

    # --- repeating call sequences -------------------------------------------
    seq = [s.tool_name or s.name for s in tools]
    cyc = _find_cycle(seq, thr)
    if cyc:
        block, reps, start = cyc
        if not (len(set(block)) == 1):
            ids = [s.span_id for s in tools[start : start + len(block) * reps]]
            out.append(Finding(
                "tool_cycle", "high",
                f"Repeating tool sequence {' → '.join(block)} ({reps}×)",
                fingerprint="cycle:" + ">".join(block), span_ids=ids,
                details={"sequence": block, "repetitions": reps},
            ))

    # --- failures ------------------------------------------------------------
    failed: dict[str, list[Span]] = defaultdict(list)
    for s in spans:
        if s.status == "error":
            failed[s.tool_name or s.name].append(s)
    for name, items in failed.items():
        ids = [s.span_id for s in items]
        err = (items[-1].error or "unknown error").splitlines()[0][:200]
        if len(items) >= 2:
            out.append(Finding(
                "repeated_failure", "high" if len(items) >= 3 else "medium",
                f"`{name}` failed {len(items)} times: {err}",
                fingerprint=name, span_ids=ids, details={"step": name, "count": len(items), "error": err},
            ))
        elif name not in looped:
            is_root = items[0].parent_span_id is None
            if not (is_root and trace.status == "error"):
                out.append(Finding(
                    "tool_error", "low", f"`{name}` failed: {err}",
                    fingerprint=name, span_ids=ids, details={"step": name, "error": err},
                ))
    if trace.status == "error":
        root_err = next((s.error for s in spans if s.parent_span_id is None and s.error), None)
        out.append(Finding(
            "agent_failure", "critical",
            f"Run failed: {(root_err or 'unknown error').splitlines()[0][:200]}",
            fingerprint="root", details={"error": root_err},
        ))

    # --- runaway agents --------------------------------------------------------
    if trace.llm_calls > cfg.max_llm_calls_per_trace:
        out.append(Finding(
            "excessive_steps", "medium",
            f"{trace.llm_calls} LLM calls in one run (limit {cfg.max_llm_calls_per_trace})",
            fingerprint="steps", details={"llm_calls": trace.llm_calls},
        ))
    if trace.status == "ok" and _is_empty(trace.output):
        out.append(Finding("empty_output", "low", "Run finished without any output",
                           fingerprint="empty"))

    # --- statistical anomalies ------------------------------------------------
    if baseline and baseline.n >= cfg.anomaly_min_samples:
        values = {
            "duration_ms": ("latency_anomaly", trace.duration_ms, "Latency", "ms"),
            "tokens": ("token_anomaly", trace.input_tokens + trace.output_tokens, "Token usage", ""),
            "cost_usd": ("cost_anomaly", trace.cost_usd, "Cost", "USD"),
        }
        for key, (typ, val, label, unit) in values.items():
            mean, std = baseline.stats.get(key, (0.0, 0.0))
            if val is None or std <= 0:
                continue
            z = (val - mean) / std
            if z >= cfg.anomaly_zscore:
                out.append(Finding(
                    typ, "medium",
                    f"{label} {_fmt(val)}{unit and ' ' + unit} is {z:.1f}σ above normal ({_fmt(mean)})",
                    fingerprint=key, details={"value": val, "mean": mean, "std": std, "z": round(z, 2)},
                ))
    return out


def _fmt(v: float) -> str:
    return f"{v:,.0f}" if abs(v) >= 100 else f"{v:.4g}"


def _find_cycle(seq: list[str], min_reps: int, max_period: int = 4) -> tuple[list[str], int, int] | None:
    """Longest-repeating block of period 2..max_period repeated >= min_reps times in a row."""
    best: tuple[list[str], int, int] | None = None
    n = len(seq)
    for p in range(2, max_period + 1):
        i = 0
        while i + p * min_reps <= n:
            block = seq[i : i + p]
            reps = 1
            while seq[i + reps * p : i + (reps + 1) * p] == block:
                reps += 1
            if reps >= min_reps and len(set(block)) > 1:
                if best is None or reps * p > len(best[0]) * best[1]:
                    best = (block, reps, i)
                i += reps * p
            else:
                i += 1
    return best


__all__ = ["Baseline", "Finding", "detect"]
_ = Counter
