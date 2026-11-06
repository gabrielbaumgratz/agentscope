import asyncio
import json
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

import agentscope


class Collector:
    def __init__(self, fail_first=0, status=202):
        self.batches, self.fail_first, self.status, self.headers = [], fail_first, status, []
        outer = self

        class H(BaseHTTPRequestHandler):
            def do_POST(self):
                body = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                outer.headers.append(dict(self.headers))
                if outer.fail_first > 0:
                    outer.fail_first -= 1
                    self.send_response(503)
                    self.end_headers()
                    return
                if outer.status >= 400:
                    self.send_response(outer.status)
                    self.end_headers()
                    self.wfile.write(b"{}")
                    return
                outer.batches.append(body)
                self.send_response(202)
                self.send_header("Content-Type", "application/json")
                self.end_headers()
                self.wfile.write(b"{}")

            def log_message(self, *a):
                pass

        self.server = HTTPServer(("127.0.0.1", 0), H)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    @property
    def spans(self):
        return [s for b in self.batches for s in b["spans"]]

    @property
    def traces(self):
        return [t for b in self.batches for t in b["traces"]]

    def close(self):
        self.server.shutdown()


@pytest.fixture()
def col():
    c = Collector()
    yield c
    c.close()


def setup_sdk(col, **kw):
    return agentscope.init(api_key="asc_test", endpoint=col.url, flush_interval=0.05, **kw)


def test_nested_spans_and_decorators(col):
    setup_sdk(col, environment="test", prompt_version="v9")

    @agentscope.tool()
    def search(q):
        return ["r1", "r2"]

    @agentscope.observe(name="agent")
    def run(question, depth=1):
        hits = search(q=question)
        with agentscope.span("chat", "llm", model="gpt-4o") as s:
            s.set_usage(10, 5)
            s.set_output("answer")
        return f"{question}:{len(hits)}"

    assert run("hi") == "hi:2"
    assert agentscope.flush()
    by = {s["name"]: s for s in col.spans}
    assert set(by) == {"agent", "search", "chat"}
    assert by["agent"]["parent_span_id"] is None
    assert by["search"]["parent_span_id"] == by["agent"]["span_id"]
    assert by["chat"]["parent_span_id"] == by["agent"]["span_id"]
    assert len({s["trace_id"] for s in col.spans}) == 1
    assert by["search"]["kind"] == "tool" and by["search"]["input"] == {"q": "hi"}
    assert by["chat"]["input_tokens"] == 10 and by["chat"]["model"] == "gpt-4o"
    assert by["agent"]["output"] == "hi:2" and by["agent"]["input"] == {"question": "hi"}
    meta = col.traces[0]
    assert meta["environment"] == "test" and meta["prompt_version"] == "v9" and meta["output"] == "hi:2"
    assert col.headers[0]["Authorization"] == "Bearer asc_test"


def test_errors_are_recorded_and_reraised(col):
    setup_sdk(col)

    @agentscope.observe()
    def boom():
        raise ValueError("bad thing")

    with pytest.raises(ValueError):
        boom()
    agentscope.flush()
    s = col.spans[0]
    assert s["status"] == "error" and "ValueError: bad thing" in s["error"]


def test_async_and_concurrent_traces_are_isolated(col):
    setup_sdk(col)

    @agentscope.observe(kind="tool")
    async def work(n):
        await asyncio.sleep(0.01)
        return n

    @agentscope.observe()
    async def main(n):
        return await work(n)

    async def go():
        return await asyncio.gather(*(main(i) for i in range(5)))

    assert asyncio.run(go()) == list(range(5))
    agentscope.flush()
    assert len({s["trace_id"] for s in col.spans}) == 5
    children = [s for s in col.spans if s["parent_span_id"]]
    parents = {s["span_id"]: s for s in col.spans if not s["parent_span_id"]}
    assert len(children) == 5 and all(c["trace_id"] == parents[c["parent_span_id"]]["trace_id"] for c in children)


def test_trace_metadata_kwargs(col):
    setup_sdk(col)
    with agentscope.span("run", "agent", tags=["a"], session_id="s1", user_ref="u1", metadata={"x": 1}):
        pass
    agentscope.flush()
    m = col.traces[0]
    assert m["tags"] == ["a"] and m["session_id"] == "s1" and m["metadata"] == {"x": 1}


def test_retries_on_5xx_then_succeeds():
    c = Collector(fail_first=2)
    try:
        agentscope.init(api_key="asc_t", endpoint=c.url, flush_interval=0.05, max_retries=3)
        with agentscope.span("x"):
            pass
        assert agentscope.flush(timeout=10)
        assert len(c.spans) == 1 and agentscope.get_tracer().dropped == 0
    finally:
        c.close()


def test_4xx_is_dropped_not_retried():
    c = Collector(status=401)
    try:
        agentscope.init(api_key="bad", endpoint=c.url, flush_interval=0.05)
        with agentscope.span("x"):
            pass
        agentscope.flush()
        assert agentscope.get_tracer().dropped >= 1 and len(c.headers) == 1
    finally:
        c.close()


def test_unreachable_server_never_breaks_user_code():
    agentscope.init(api_key="asc_t", endpoint="http://127.0.0.1:9", flush_interval=0.05,
                    max_retries=0, timeout=0.5)

    @agentscope.observe()
    def f():
        return 42

    assert f() == 42
    agentscope.flush(timeout=3)


def test_disabled_and_uninitialised_are_noops():
    agentscope.init(api_key="", endpoint="http://x")  # no key -> disabled

    @agentscope.observe()
    def f(x):
        with agentscope.span("inner") as s:
            s.set_output(1)
            s.set_usage(1, 2)
        return x * 2

    assert f(2) == 4 and agentscope.flush()


def test_unserializable_values(col):
    setup_sdk(col)

    class Weird:
        def __repr__(self):
            return "<weird>"

    with agentscope.span("w", input={"obj": Weird(), "b": b"123", "n": {1, 2}}) as s:
        s.set_output(Weird())
    agentscope.flush()
    sp = col.spans[0]
    assert sp["input"]["obj"] == "<weird>" and sp["input"]["b"] == "<3 bytes>" and sp["output"] == "<weird>"


# ---- integrations (fake clients; no network, no vendor SDK needed) -------------------------
class NS:
    def __init__(self, **kw):
        self.__dict__.update(kw)


def fake_openai():
    def create(**kwargs):
        if kwargs.get("stream"):
            def gen():
                for t in ("Hel", "lo"):
                    yield NS(choices=[NS(delta=NS(content=t))], usage=None)
                yield NS(choices=[], usage=NS(prompt_tokens=7, completion_tokens=2))
            return gen()
        msg = NS(content="hello", tool_calls=None)
        return NS(choices=[NS(message=msg)], usage=NS(prompt_tokens=11, completion_tokens=3), model="gpt-4o-2024")

    return NS(chat=NS(completions=NS(create=create)))


def test_openai_instrumentation(col):
    setup_sdk(col)
    client = agentscope.instrument_openai(fake_openai())
    agentscope.instrument_openai(client)  # idempotent
    msgs = [{"role": "user", "content": "hi"}]
    with agentscope.span("agent"):
        r = client.chat.completions.create(model="gpt-4o", messages=msgs, temperature=0.2)
        assert r.choices[0].message.content == "hello"
        chunks = list(client.chat.completions.create(model="gpt-4o", messages=msgs, stream=True))
        assert len(chunks) == 3
    agentscope.flush()
    llm = [s for s in col.spans if s["kind"] == "llm"]
    assert len(llm) == 2 and all(s["parent_span_id"] for s in llm)
    plain = next(s for s in llm if s["input_tokens"] == 11)
    assert plain["output"] == "hello" and plain["input"]["messages"] == msgs and plain["input"]["temperature"] == 0.2
    streamed = next(s for s in llm if s["input_tokens"] == 7)
    assert streamed["output"] == "Hello" and streamed["output_tokens"] == 2


def test_openai_async_instrumentation(col):
    setup_sdk(col)

    async def create(**kwargs):
        return NS(choices=[NS(message=NS(content="async-ok", tool_calls=None))],
                  usage=NS(prompt_tokens=1, completion_tokens=1), model="m")

    client = agentscope.instrument_openai(NS(chat=NS(completions=NS(create=create))))
    asyncio.run(client.chat.completions.create(model="m", messages=[]))
    agentscope.flush()
    assert col.spans[0]["output"] == "async-ok"


def test_openai_error_is_recorded(col):
    setup_sdk(col)

    def create(**kwargs):
        raise RuntimeError("rate limited")

    client = agentscope.instrument_openai(NS(chat=NS(completions=NS(create=create))))
    with pytest.raises(RuntimeError):
        client.chat.completions.create(model="m", messages=[])
    agentscope.flush()
    assert col.spans[0]["status"] == "error"


def test_anthropic_instrumentation(col):
    setup_sdk(col)

    def create(**kwargs):
        return NS(content=[NS(type="text", text="bonjour"), NS(type="tool_use", name="calc", input={"a": 1})],
                  usage=NS(input_tokens=20, output_tokens=8), model="claude-sonnet-x")

    client = agentscope.instrument_anthropic(NS(messages=NS(create=create)))
    client.messages.create(model="claude-sonnet-x", system="be brief", max_tokens=100,
                           messages=[{"role": "user", "content": "salut"}])
    agentscope.flush()
    s = col.spans[0]
    assert s["input"]["messages"][0] == {"role": "system", "content": "be brief"}
    assert s["output"]["content"] == "bonjour" and s["output"]["tool_calls"][0]["name"] == "calc"
    assert s["input_tokens"] == 20 and s["output_tokens"] == 8
