"""Model pricing (USD per 1M tokens).

Nothing is built in: provider prices change too often for a bundled table to stay right, so every
project defines the prices of the models it actually uses. A price for "gpt-4o" also covers
dated variants such as "gpt-4o-2024-08-06" (longest matching prefix wins).
"""
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..models import ModelPrice, Span, Trace


class PriceBook:
    """Resolves prices for one project. Load once per request/batch."""

    def __init__(self, db: Session, project_id: int):
        rows = db.scalars(select(ModelPrice).where(ModelPrice.project_id == project_id)).all()
        self.prices = {r.model.lower(): (r.input_per_mtok, r.output_per_mtok) for r in rows}

    def lookup(self, model: str | None) -> tuple[float, float] | None:
        if not model or not self.prices:
            return None
        m = model.lower()
        if m in self.prices:
            return self.prices[m]
        best = max((k for k in self.prices if m.startswith(k)), key=len, default=None)
        return self.prices[best] if best else None

    def cost(self, model: str | None, input_tokens: int, output_tokens: int) -> float:
        price = self.lookup(model)
        if price is None:
            return 0.0
        return (input_tokens * price[0] + output_tokens * price[1]) / 1_000_000


def unpriced_models(db: Session, project_id: int) -> list[dict]:
    """Models that appear in the project's runs but have no price yet (cost shows as $0)."""
    book = PriceBook(db, project_id)
    rows = db.execute(
        select(
            Span.model, func.count(), func.sum(Span.input_tokens + Span.output_tokens),
        ).where(Span.project_id == project_id, Span.model.is_not(None))
        .group_by(Span.model).order_by(func.count().desc())
    ).all()
    return [
        {"model": m, "calls": c, "tokens": int(t or 0)} for m, c, t in rows if book.lookup(m) is None
    ]


def recompute_costs(db: Session, project_id: int, model: str) -> int:
    """After a price is set, fill in the cost of past calls that were recorded as $0.

    Only spans with tokens and no cost are touched, so costs reported by the SDK stay as sent.
    Returns the number of spans updated."""
    book = PriceBook(db, project_id)
    spans = db.scalars(
        select(Span).where(
            Span.project_id == project_id, Span.model.is_not(None),
            (Span.cost_usd == 0) | (Span.cost_usd.is_(None)),
            (Span.input_tokens > 0) | (Span.output_tokens > 0),
        )
    ).all()
    touched: set[int] = set()
    n = 0
    for s in spans:
        if book.lookup(s.model) is None or not s.model.lower().startswith(model.lower()):
            continue
        s.cost_usd = book.cost(s.model, s.input_tokens, s.output_tokens)
        touched.add(s.trace_pk)
        n += 1
    db.flush()
    for pk in touched:  # trace totals are the sum of their spans
        total = db.scalar(select(func.coalesce(func.sum(Span.cost_usd), 0.0)).where(Span.trace_pk == pk))
        db.execute(update(Trace).where(Trace.id == pk).values(cost_usd=total))
    return n
