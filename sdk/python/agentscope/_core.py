"""AgentScope SDK core: spans, context propagation and the background exporter.

Design rules
  * Zero dependencies (stdlib only).
  * Instrumentation NEVER raises into user code and never blocks it: spans are queued and
    shipped by a daemon thread in batches, with retry + backoff.
  * Safe when not initialised: everything degrades to a no-op.
"""
from __future__ import annotations

import atexit
import contextvars
import dataclasses
import json
import logging
import queue
import threading
import time
import traceback
import urllib.error
import urllib.request
import uuid
from datetime import datetime, timezone
from typing import Any

log = logging.getLogger("agentscope")

_current: contextvars.ContextVar[Span | None] = contextvars.ContextVar("agentscope_span", default=None)
_VALID_KINDS = {"agent", "llm", "tool", "retriever", "chain", "custom"}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _new_id() -> str:
    return uuid.uuid4().hex[:16]


def safe(value: Any, limit: int = 8000, depth: int = 0) -> Any:
    """Make any Python value JSON-serialisable and bounded in size."""
    if value is None or isinstance(value, (bool, int, float)):
        return value
    if isinstance(value, str):
        return value if len(value) <= limit else value[:limit] + "…"
    if depth > 6:
        return repr(value)[:200]
    try:
        if isinstance(value, dict):
            return {str(k): safe(v, limit, depth + 1) for k, v in list(value.items())[:200]}
        if isinstance(value, (list, tuple, set, frozenset)):
            return [safe(v, limit, depth + 1) for v in list(value)[:200]]
        if hasattr(value, "model_dump"):  # pydantic v2
            return safe(value.model_dump(), limit, depth + 1)
        if dataclasses.is_dataclass(value) and not isinstance(value, type):
            return safe(dataclasses.asdict(value), limit, depth + 1)
        if isinstance(value, bytes):
            return f"<{len(value)} bytes>"
    except Exception:  # pragma: no cover - defensive
        pass
    return repr(value)[:limit]


class Span:
    """A unit of work. Use via `agentscope.span(...)` / `@observe`, not directly."""

    def __init__(self, tracer: Tracer, name: str, kind: str, parent: Span | None,
                 input: Any = None, trace_meta: dict | None = None, model: str | None = None):
        self.tracer = tracer
        self.name = name
        self.kind = kind if kind in _VALID_KINDS else "custom"
        self.parent = parent
        self.trace_id = parent.trace_id if parent else _new_id() + _new_id()
        self.span_id = _new_id()
        self.start_time = _now()
        self.input = input
        self.output: Any = None
        self.model = model
        self.tool_name = name if self.kind == "tool" else None
        self.error: str | None = None
        self.input_tokens: int | None = None
        self.output_tokens: int | None = None
        self.cost_usd: float | None = None
        self.attributes: dict[str, Any] = {}
        self.trace_meta: dict[str, Any] = trace_meta or {}
        self._token: contextvars.Token | None = None
        self._ended = False

    # --- user-facing API ---------------------------------------------------------
    def set_input(self, value: Any) -> Span:
        self.input = value
        return self

    def set_output(self, value: Any) -> Span:
        self.output = value
        return self

    def set_attribute(self, key: str, value: Any) -> Span:
        self.attributes[key] = value
        return self

    def set_usage(self, input_tokens: int | None = None, output_tokens: int | None = None,
                  model: str | None = None, cost_usd: float | None = None) -> Span:
        self.input_tokens = input_tokens if input_tokens is not None else self.input_tokens
        self.output_tokens = output_tokens if output_tokens is not None else self.output_tokens
        self.model = model or self.model
        self.cost_usd = cost_usd if cost_usd is not None else self.cost_usd
        return self

    def record_error(self, exc: BaseException) -> Span:
        tb = "".join(traceback.format_exception_only(type(exc), exc)).strip()
        self.error = tb
        return self

    @property
    def trace(self) -> str:
        return self.trace_id

    # --- context manager ---------------------------------------------------------
    def __enter__(self) -> Span:
        self._token = _current.set(self)
        return self

    def __exit__(self, exc_type, exc, tb) -> bool:
        if exc is not None:
            self.record_error(exc)
        self.end()
        return False  # never swallow user exceptions

    async def __aenter__(self) -> Span:
        return self.__enter__()

    async def __aexit__(self, exc_type, exc, tb) -> bool:
        return self.__exit__(exc_type, exc, tb)

    def end(self) -> None:
        if self._ended:
            return
        self._ended = True
        if self._token is not None:
            try:
                _current.reset(self._token)
            except ValueError:  # ended from a different context (e.g. streaming wrapper)
                _current.set(self.parent)
        try:
            self.tracer._emit(self)
        except Exception:  # pragma: no cover
            log.debug("agentscope: emit failed", exc_info=True)

    def to_payload(self, limit: int) -> dict[str, Any]:
        d: dict[str, Any] = {
            "trace_id": self.trace_id, "span_id": self.span_id,
            "parent_span_id": self.parent.span_id if self.parent else None,
            "name": self.name, "kind": self.kind,
            "status": "error" if self.error else "ok",
            "start_time": self.start_time, "end_time": getattr(self, "end_time", None) or _now(),
            "attributes": safe(self.attributes, limit),
        }
        for key in ("model", "tool_name", "error", "input_tokens", "output_tokens", "cost_usd"):
            v = getattr(self, key)
            if v is not None:
                d[key] = v
        if self.input is not None:
            d["input"] = safe(self.input, limit)
        if self.output is not None:
            d["output"] = safe(self.output, limit)
        return d


class _NoopSpan(Span):
    """Returned when the SDK is disabled/uninitialised so user code runs unchanged."""

    def __init__(self) -> None:  # super().__init__ is intentionally skipped
        self.name = "noop"
        self.kind = "custom"
        self.parent = None
        self.trace_id = self.span_id = ""
        self.attributes = {}
        self.trace_meta = {}
        self.input = self.output = self.model = self.error = None
        self.tool_name = None
        self.input_tokens = self.output_tokens = self.cost_usd = None
        self._token = None
        self._ended = True

    def __enter__(self):
        return self

    def __exit__(self, *a):
        return False

    def end(self) -> None:
        return None


class Tracer:
    def __init__(self, api_key: str, endpoint: str, environment: str | None = None,
                 prompt_version: str | None = None, flush_interval: float = 2.0,
                 max_batch: int = 100, max_queue: int = 10_000, max_field_chars: int = 8000,
                 timeout: float = 10.0, max_retries: int = 3, enabled: bool = True,
                 debug: bool = False):
        self.api_key = api_key
        self.url = endpoint.rstrip("/") + "/v1/ingest"
        self.environment = environment
        self.prompt_version = prompt_version
        self.flush_interval = flush_interval
        self.max_batch = max_batch
        self.max_field_chars = max_field_chars
        self.timeout = timeout
        self.max_retries = max_retries
        self.enabled = enabled and bool(api_key)
        self.dropped = 0
        self.sent = 0
        if debug:
            logging.basicConfig(level=logging.DEBUG)
            log.setLevel(logging.DEBUG)
        self._q: queue.Queue[tuple[str, dict]] = queue.Queue(maxsize=max_queue)
        self._stop = threading.Event()
        self._wake = threading.Event()
        self._idle = threading.Condition()
        self._inflight = 0
        self._thread: threading.Thread | None = None
        if self.enabled:
            self._thread = threading.Thread(target=self._run, name="agentscope-exporter", daemon=True)
            self._thread.start()
            atexit.register(self.shutdown)

    # --- span creation -------------------------------------------------------------
    def start_span(self, name: str, kind: str = "custom", input: Any = None, model: str | None = None,
                   **trace_meta: Any) -> Span:
        if not self.enabled:
            return _NoopSpan()
        parent = _current.get()
        if parent is not None and isinstance(parent, _NoopSpan):
            parent = None
        return Span(self, name, kind, parent, input=input, trace_meta=trace_meta, model=model)

    # --- export pipeline -------------------------------------------------------------
    def _emit(self, span: Span) -> None:
        span.end_time = _now()  # type: ignore[attr-defined]
        item = ("span", span.to_payload(self.max_field_chars))
        self._put(item)
        if span.parent is None:  # root span carries the trace-level metadata
            meta = {"trace_id": span.trace_id, **{k: v for k, v in span.trace_meta.items() if v is not None}}
            meta.setdefault("environment", self.environment)
            meta.setdefault("prompt_version", self.prompt_version)
            if span.input is not None:
                meta["input"] = safe(span.input, self.max_field_chars)
            if span.output is not None:
                meta["output"] = safe(span.output, self.max_field_chars)
            self._put(("trace", {k: v for k, v in meta.items() if v is not None}))

    def _put(self, item: tuple[str, dict]) -> None:
        try:
            self._q.put_nowait(item)
            if self._q.qsize() >= self.max_batch:
                self._wake.set()
        except queue.Full:
            self.dropped += 1

    def _drain(self) -> list[tuple[str, dict]]:
        items: list[tuple[str, dict]] = []
        while len(items) < self.max_batch:
            try:
                items.append(self._q.get_nowait())
            except queue.Empty:
                break
        return items

    def _run(self) -> None:
        while not self._stop.is_set():
            self._wake.wait(self.flush_interval)
            self._wake.clear()
            self._flush_pending()
        self._flush_pending()

    def _flush_pending(self) -> None:
        while True:
            with self._idle:
                items = self._drain()
                if not items:
                    self._idle.notify_all()
                    return
                self._inflight += 1
            try:
                self._send(items)
            except Exception:  # pragma: no cover
                log.debug("agentscope: send crashed", exc_info=True)
            finally:
                with self._idle:
                    self._inflight -= 1
                    self._idle.notify_all()

    def _send(self, items: list[tuple[str, dict]]) -> None:
        body = json.dumps({
            "spans": [p for k, p in items if k == "span"],
            "traces": [p for k, p in items if k == "trace"],
        }).encode()
        req = urllib.request.Request(
            self.url, data=body, method="POST",
            headers={"Content-Type": "application/json", "Authorization": f"Bearer {self.api_key}",
                     "User-Agent": "agentscope-python/0.1"},
        )
        delay = 0.5
        for attempt in range(self.max_retries + 1):
            try:
                with urllib.request.urlopen(req, timeout=self.timeout) as r:
                    r.read()
                self.sent += len(items)
                return
            except urllib.error.HTTPError as e:
                if e.code < 500 and e.code != 429:  # client error: retrying cannot help
                    log.warning("agentscope: batch rejected (%s): %s", e.code, e.read()[:300])
                    self.dropped += len(items)
                    return
            except Exception as e:
                log.debug("agentscope: send failed: %s", e)
            if attempt < self.max_retries:
                time.sleep(delay)
                delay *= 2
        self.dropped += len(items)

    def flush(self, timeout: float = 10.0) -> bool:
        """Block until everything queued so far has been sent (or dropped)."""
        if not self.enabled:
            return True
        deadline = time.monotonic() + timeout
        self._wake.set()
        with self._idle:
            while self._q.qsize() > 0 or self._inflight > 0:
                left = deadline - time.monotonic()
                if left <= 0:
                    return False
                self._wake.set()
                self._idle.wait(min(left, 0.2))
        return True

    def shutdown(self) -> None:
        if not self.enabled or self._stop.is_set():
            return
        self.flush(timeout=5.0)
        self._stop.set()
        self._wake.set()
        if self._thread:
            self._thread.join(timeout=5.0)


def current_span() -> Span | None:
    s = _current.get()
    return None if isinstance(s, _NoopSpan) else s
