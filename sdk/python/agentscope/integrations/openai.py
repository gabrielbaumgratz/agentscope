"""Auto-instrumentation for the OpenAI Python client (and OpenAI-compatible clients).

    client = agentscope.instrument_openai(OpenAI())

Records model, messages, output text / tool calls, token usage. Handles sync, async and
streaming (`stream=True`) calls. Duck-typed: works with any object exposing
`client.chat.completions.create`.
"""
from __future__ import annotations

import functools
import inspect
from typing import Any

from .. import _core


def _get(obj: Any, name: str, default: Any = None) -> Any:
    return obj.get(name, default) if isinstance(obj, dict) else getattr(obj, name, default)


def _call_params(kwargs: dict) -> dict:
    return {k: v for k, v in kwargs.items()
            if k in ("temperature", "top_p", "max_tokens", "max_completion_tokens", "tools",
                     "tool_choice", "response_format", "seed", "stop")}


def _extract_output(resp: Any) -> Any:
    choices = _get(resp, "choices") or []
    if not choices:
        return None
    msg = _get(choices[0], "message")
    content = _get(msg, "content")
    calls = _get(msg, "tool_calls")
    if calls:
        return {"content": content, "tool_calls": [
            {"name": _get(_get(c, "function"), "name"), "arguments": _get(_get(c, "function"), "arguments")}
            for c in calls]}
    return content


def _finish(span: _core.Span, resp: Any) -> None:
    usage = _get(resp, "usage")
    span.set_output(_extract_output(resp))
    if usage is not None:
        span.set_usage(_get(usage, "prompt_tokens"), _get(usage, "completion_tokens"),
                       model=_get(resp, "model"))
    elif _get(resp, "model"):
        span.model = _get(resp, "model")


class _Stream:
    """Wraps a sync stream: yields chunks unchanged, closes the span when exhausted."""

    def __init__(self, inner: Any, span: _core.Span):
        self._inner, self._span = inner, span
        self._parts: list[str] = []
        self._usage: Any = None

    def __iter__(self):
        try:
            for chunk in self._inner:
                try:
                    for ch in _get(chunk, "choices") or []:
                        piece = _get(_get(ch, "delta"), "content")
                        if piece:
                            self._parts.append(piece)
                    if _get(chunk, "usage") is not None:
                        self._usage = _get(chunk, "usage")
                except Exception:
                    pass
                yield chunk
        except BaseException as e:
            self._span.record_error(e)
            raise
        finally:
            self._span.set_output("".join(self._parts))
            if self._usage is not None:
                self._span.set_usage(_get(self._usage, "prompt_tokens"),
                                     _get(self._usage, "completion_tokens"))
            self._span.end()

    def __getattr__(self, item: str) -> Any:
        return getattr(self._inner, item)


def _start(kwargs: dict) -> _core.Span:
    from .. import get_tracer

    model = kwargs.get("model")
    sp = get_tracer().start_span(
        f"openai.chat {model}" if model else "openai.chat", "llm",
        input={"messages": kwargs.get("messages"), **_call_params(kwargs)}, model=model)
    return sp


def instrument(client: Any) -> Any:
    completions = client.chat.completions
    original = completions.create
    if getattr(original, "_agentscope_wrapped", False):
        return client

    if inspect.iscoroutinefunction(original):
        @functools.wraps(original)
        async def awrapped(*args: Any, **kwargs: Any) -> Any:
            with _start(kwargs) as span:
                resp = await original(*args, **kwargs)
                _finish(span, resp)
                return resp

        completions.create = awrapped
        awrapped._agentscope_wrapped = True  # type: ignore[attr-defined]
        return client

    @functools.wraps(original)
    def wrapped(*args: Any, **kwargs: Any) -> Any:
        span = _start(kwargs)
        if kwargs.get("stream"):
            try:
                stream = original(*args, **kwargs)
            except BaseException as e:
                span.record_error(e)
                span.end()
                raise
            return _Stream(stream, span)
        with span:
            resp = original(*args, **kwargs)
            _finish(span, resp)
            return resp

    completions.create = wrapped
    wrapped._agentscope_wrapped = True  # type: ignore[attr-defined]
    return client
