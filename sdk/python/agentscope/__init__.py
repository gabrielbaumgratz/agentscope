"""AgentScope: observability for AI agents.

    import agentscope
    agentscope.init(api_key="asc_...", endpoint="http://localhost:8000")

    @agentscope.observe()                       # root agent span (or child if nested)
    def run_agent(question): ...

    @agentscope.tool()                          # tool call
    def search(q): ...

    with agentscope.span("rerank", kind="custom") as s:
        s.set_output(result)
"""
from __future__ import annotations

import functools
import inspect
import os
from typing import Any, Callable

from ._core import Span, Tracer, current_span, safe

__all__ = [
    "init", "span", "observe", "tool", "llm", "flush", "shutdown", "current_span",
    "instrument_openai", "instrument_anthropic", "get_tracer", "Span", "Tracer",
]
__version__ = "0.1.0"

_tracer: Tracer | None = None
_DISABLED = Tracer("", "http://localhost", enabled=False)


def init(api_key: str | None = None, endpoint: str | None = None, *, environment: str | None = None,
         prompt_version: str | None = None, enabled: bool = True, **kwargs: Any) -> Tracer:
    """Configure the SDK. Falls back to AGENTSCOPE_API_KEY / AGENTSCOPE_ENDPOINT env vars."""
    global _tracer
    if _tracer is not None:
        _tracer.shutdown()
    _tracer = Tracer(
        api_key or os.getenv("AGENTSCOPE_API_KEY", ""),
        endpoint or os.getenv("AGENTSCOPE_ENDPOINT", "http://localhost:8000"),
        environment=environment or os.getenv("AGENTSCOPE_ENVIRONMENT"),
        prompt_version=prompt_version or os.getenv("AGENTSCOPE_PROMPT_VERSION"),
        enabled=enabled, **kwargs,
    )
    return _tracer


def get_tracer() -> Tracer:
    return _tracer or _DISABLED


def span(name: str, kind: str = "custom", input: Any = None, model: str | None = None,
         **trace_meta: Any) -> Span:
    """Context manager (sync or async). Extra kwargs (prompt_version, tags, session_id,
    user_ref, metadata, environment) apply to the trace when this is the root span."""
    return get_tracer().start_span(name, kind, input=input, model=model, **trace_meta)


def observe(name: str | None = None, kind: str = "agent", capture_input: bool = True,
            capture_output: bool = True, **trace_meta: Any) -> Callable:
    """Decorator for sync/async functions. Records args, return value, errors and duration."""

    def deco(fn: Callable) -> Callable:
        label = name or fn.__name__
        sig = inspect.signature(fn)

        def _input(args: tuple, kwargs: dict) -> Any:
            if not capture_input:
                return None
            try:
                bound = sig.bind_partial(*args, **kwargs)
                data = {k: v for k, v in bound.arguments.items() if k not in ("self", "cls")}
                return data
            except Exception:
                return None

        if inspect.iscoroutinefunction(fn):
            @functools.wraps(fn)
            async def awrapper(*args: Any, **kwargs: Any) -> Any:
                with span(label, kind, input=_input(args, kwargs), **trace_meta) as s:
                    result = await fn(*args, **kwargs)
                    if capture_output:
                        s.set_output(result)
                    return result

            return awrapper

        @functools.wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            with span(label, kind, input=_input(args, kwargs), **trace_meta) as s:
                result = fn(*args, **kwargs)
                if capture_output:
                    s.set_output(result)
                return result

        return wrapper

    return deco


def tool(name: str | None = None, **kw: Any) -> Callable:
    """Shorthand for @observe(kind="tool")."""
    return observe(name, kind="tool", **kw)


def llm(name: str | None = None, model: str | None = None, **kw: Any) -> Callable:
    """Shorthand for @observe(kind="llm"). Call `current_span().set_usage(...)` inside."""
    return observe(name, kind="llm", **kw)


def flush(timeout: float = 10.0) -> bool:
    return get_tracer().flush(timeout)


def shutdown() -> None:
    get_tracer().shutdown()


def instrument_openai(client: Any) -> Any:
    from .integrations.openai import instrument

    return instrument(client)


def instrument_anthropic(client: Any) -> Any:
    from .integrations.anthropic import instrument

    return instrument(client)


_ = safe
