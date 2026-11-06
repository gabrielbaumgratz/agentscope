"""Model pricing (USD per 1M tokens). Built-in defaults, overridable per project."""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import ModelPrice

# (input, output) USD / 1M tokens. Longest-prefix match wins. Defaults are approximate and
# meant to be overridden through the API when provider pricing changes.
DEFAULT_PRICES: dict[str, tuple[float, float]] = {
    "gpt-4o-mini": (0.15, 0.60),
    "gpt-4o": (2.50, 10.00),
    "gpt-4.1-nano": (0.10, 0.40),
    "gpt-4.1-mini": (0.40, 1.60),
    "gpt-4.1": (2.00, 8.00),
    "o4-mini": (1.10, 4.40),
    "o3": (2.00, 8.00),
    "claude-opus": (15.0, 75.0),
    "claude-sonnet": (3.0, 15.0),
    "claude-3-5-sonnet": (3.0, 15.0),
    "claude-haiku": (1.0, 5.0),
    "claude-3-5-haiku": (0.80, 4.0),
    "gemini-2.5-pro": (1.25, 10.0),
    "gemini-2.5-flash": (0.30, 2.50),
    "gemini-2.0-flash": (0.10, 0.40),
    "mock": (1.0, 2.0),
}


class PriceBook:
    """Resolves prices for one project. Load once per request/batch."""

    def __init__(self, db: Session, project_id: int):
        rows = db.scalars(select(ModelPrice).where(ModelPrice.project_id == project_id)).all()
        self.overrides = {r.model: (r.input_per_mtok, r.output_per_mtok) for r in rows}

    def lookup(self, model: str | None) -> tuple[float, float] | None:
        if not model:
            return None
        if model in self.overrides:
            return self.overrides[model]
        m = model.lower()
        best = max((k for k in DEFAULT_PRICES if m.startswith(k)), key=len, default=None)
        return DEFAULT_PRICES[best] if best else None

    def cost(self, model: str | None, input_tokens: int, output_tokens: int) -> float:
        price = self.lookup(model)
        if price is None:
            return 0.0
        return (input_tokens * price[0] + output_tokens * price[1]) / 1_000_000
