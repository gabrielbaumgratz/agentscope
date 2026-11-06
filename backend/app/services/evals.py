"""Evaluation rules: deterministic checks plus an optional LLM judge."""
import json
import re
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import EvalResult, EvalRule, Trace
from .replay import get_provider, output_text

REQUIRED: dict[str, tuple[str, type | tuple]] = {
    "contains": ("text", str),
    "not_contains": ("text", str),
    "regex": ("pattern", str),
    "min_length": ("chars", int),
    "max_length": ("chars", int),
    "max_latency_ms": ("ms", (int, float)),
    "max_cost_usd": ("usd", (int, float)),
    "llm_judge": ("criteria", str),
}


def validate_config(kind: str, config: dict) -> None:
    """Raise ValueError when a rule config is unusable."""
    if kind in REQUIRED:
        key, typ = REQUIRED[kind]
        if not isinstance(config.get(key), typ) or isinstance(config.get(key), bool):
            raise ValueError(f"config.{key} is required for '{kind}'")
    if kind == "regex":
        try:
            re.compile(config["pattern"])
        except re.error as e:
            raise ValueError(f"invalid regex: {e}") from e
    if kind == "llm_judge" and not 0 <= float(config.get("threshold", 0.7)) <= 1:
        raise ValueError("config.threshold must be between 0 and 1")


@dataclass
class Verdict:
    passed: bool
    score: float
    detail: str


def evaluate(rule: EvalRule, trace: Trace) -> Verdict:
    cfg: dict[str, Any] = rule.config or {}
    text = output_text(trace.output)
    k = rule.kind
    if k in ("contains", "not_contains"):
        needle, hay = cfg["text"], text
        if not cfg.get("case_sensitive", False):
            needle, hay = needle.lower(), hay.lower()
        found = needle in hay
        ok = found if k == "contains" else not found
        return Verdict(ok, float(ok), f"{'found' if found else 'did not find'} {cfg['text']!r}")
    if k == "regex":
        ok = re.search(cfg["pattern"], text) is not None
        return Verdict(ok, float(ok), f"pattern {'matched' if ok else 'did not match'}")
    if k == "json_valid":
        if isinstance(trace.output, (dict, list)):
            return Verdict(True, 1.0, "output is structured JSON")
        try:
            json.loads(text)
            return Verdict(True, 1.0, "valid JSON")
        except (ValueError, TypeError):
            return Verdict(False, 0.0, "output is not valid JSON")
    if k == "min_length":
        ok = len(text) >= cfg["chars"]
        return Verdict(ok, float(ok), f"{len(text)} chars (min {cfg['chars']})")
    if k == "max_length":
        ok = len(text) <= cfg["chars"]
        return Verdict(ok, float(ok), f"{len(text)} chars (max {cfg['chars']})")
    if k == "max_latency_ms":
        ms = trace.duration_ms or 0
        ok = ms <= cfg["ms"]
        return Verdict(ok, float(ok), f"{ms:.0f} ms (max {cfg['ms']})")
    if k == "max_cost_usd":
        ok = trace.cost_usd <= cfg["usd"]
        return Verdict(ok, float(ok), f"${trace.cost_usd:.5f} (max ${cfg['usd']})")
    if k == "no_errors":
        ok = trace.error_count == 0
        return Verdict(ok, float(ok), f"{trace.error_count} failing step(s)")
    if k == "llm_judge":
        return _judge(cfg, trace, text)
    return Verdict(False, 0.0, f"unknown rule kind {k}")


def _judge(cfg: dict, trace: Trace, text: str) -> Verdict:
    system = (
        "You are an evaluator. Grade the assistant output against the criteria. "
        'Reply ONLY with JSON: {"score": <0..1>, "reason": "<short>"}.'
    )
    user = (
        f"Criteria: {cfg['criteria']}\n\nInput: {output_text(trace.input)[:4000]}\n\n"
        f"Output: {text[:6000]}"
    )
    try:
        res = get_provider().complete(
            cfg.get("model", "gpt-4o-mini"),
            [{"role": "system", "content": system}, {"role": "user", "content": user}],
            0,
        )
        m = re.search(r"\{.*\}", res.text, re.S)
        data = json.loads(m.group(0)) if m else {}
        score = max(0.0, min(1.0, float(data["score"])))
    except Exception as e:  # provider down / bad JSON must not crash the pipeline
        return Verdict(False, 0.0, f"judge unavailable: {getattr(e, 'detail', e)}")
    return Verdict(score >= float(cfg.get("threshold", 0.7)), score, str(data.get("reason", "")))


def run_rules(db: Session, trace: Trace) -> int:
    """Evaluate every enabled rule of the trace's project; upsert results. Returns #rules run."""
    rules = db.scalars(
        select(EvalRule).where(EvalRule.project_id == trace.project_id, EvalRule.enabled.is_(True))
    ).all()
    existing = {
        r.rule_id: r
        for r in db.scalars(
            select(EvalResult).where(EvalResult.trace_pk == trace.id, EvalResult.source == "rule")
        )
    }
    for rule in rules:
        v = evaluate(rule, trace)
        row = existing.get(rule.id)
        if row is None:
            row = EvalResult(
                project_id=trace.project_id, trace_pk=trace.id, rule_id=rule.id, source="rule",
                passed=v.passed, score=v.score, detail=v.detail,
            )
            db.add(row)
        else:
            row.passed, row.score, row.detail = v.passed, v.score, v.detail
    return len(rules)
