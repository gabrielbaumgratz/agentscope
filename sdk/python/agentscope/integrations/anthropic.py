"""Auto-instrumentation for the Anthropic Python client (`client.messages.create`).

    client = agentscope.instrument_anthropic(Anthropic())

Non-streaming sync and async calls are recorded. The system prompt is stored as the first
message so recorded calls can be replayed from the dashboard.
"""
from __future__ import annotations

import functools
import inspect
from typing import Any

from .. import _core
from .openai import _get


def _messages(kwargs: dict) -> list:
    msgs = list(kwargs.get("messages") or [])
    system = kwargs.get("system")
    if isinstance(system, list):  # content blocks
        system = " ".join(str(_get(b, "text", "")) for b in system)
    return [{"role": "system", "content": system}, *msgs] if system else msgs


def _finish(span: _core.Span, resp: Any) -> None:
    blocks = _get(resp, "content") or []
    text = "".join(_get(b, "text", "") or "" for b in blocks if _get(b, "type") == "text")
    tools = [{"name": _get(b, "name"), "input": _get(b, "input")}
             for b in blocks if _get(b, "type") == "tool_use"]
    span.set_output({"content": text, "tool_calls": tools} if tools else text)
    usage = _get(resp, "usage")
    if usage is not None:
        span.set_usage(_get(usage, "input_tokens"), _get(usage, "output_tokens"),
                       model=_get(resp, "model"))


def _start(kwargs: dict) -> _core.Span:
    from .. import get_tracer

    model = kwargs.get("model")
    return get_tracer().start_span(
        f"anthropic.messages {model}" if model else "anthropic.messages", "llm",
        input={"messages": _messages(kwargs), "max_tokens": kwargs.get("max_tokens"),
               "temperature": kwargs.get("temperature"), "tools": kwargs.get("tools")},
        model=model)


def instrument(client: Any) -> Any:
    messages = client.messages
    original = messages.create
    if getattr(original, "_agentscope_wrapped", False):
        return client

    if inspect.iscoroutinefunction(original):
        @functools.wraps(original)
        async def awrapped(*args: Any, **kwargs: Any) -> Any:
            with _start(kwargs) as span:
                resp = await original(*args, **kwargs)
                _finish(span, resp)
                return resp

        messages.create = awrapped
        awrapped._agentscope_wrapped = True  # type: ignore[attr-defined]
        return client

    @functools.wraps(original)
    def wrapped(*args: Any, **kwargs: Any) -> Any:
        if kwargs.get("stream"):  # streaming is passed through untraced (documented limitation)
            return original(*args, **kwargs)
        with _start(kwargs) as span:
            resp = original(*args, **kwargs)
            _finish(span, resp)
            return resp

    messages.create = wrapped
    wrapped._agentscope_wrapped = True  # type: ignore[attr-defined]
    return client
