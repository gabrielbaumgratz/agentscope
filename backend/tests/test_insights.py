import json
from datetime import timedelta

from app.config import Settings
from app.services.detection import Baseline, _find_cycle
from tests.conftest import T0, new_id, span

WIN = {"since": (T0 - timedelta(hours=1)).isoformat(), "until": (T0 + timedelta(days=1)).isoformat()}


def post_trace(client, key, tid, spans, **meta):
    body = {"traces": [{"trace_id": tid, **meta}], "spans": spans}
    r = client.post("/v1/ingest", json=body, headers={"X-API-Key": key})
    assert r.status_code == 202, r.text


def issues(client, hdr, pid, **params):
    params.setdefault("status", "open")
    return client.get(f"/v1/projects/{pid}/issues", params=params, headers=hdr).json()


# ---- detection -----------------------------------------------------------------
def test_detects_tool_loop(client, h):
    hdr, pid, key = h.setup()
    spans = [span("loop", "r", "agent", "agent", 0, 10, output="gave up")]
    for i in range(4):
        spans.append(span("loop", f"t{i}", "web_search", "tool", i, 0.5, parent="r",
                          input={"q": "same query"}))
    post_trace(client, key, "loop", spans)
    found = issues(client, hdr, pid)
    assert [i["type"] for i in found] == ["tool_loop"]
    assert "4 times" in found[0]["message"] and len(found[0]["span_ids"]) == 4
    t = client.get(f"/v1/projects/{pid}/traces/loop", headers=hdr).json()
    assert t["issue_count"] == 1 and len(t["issues"]) == 1


def test_different_args_are_not_a_loop(client, h):
    hdr, pid, key = h.setup()
    spans = [span("ok", "r", "agent", "agent", 0, 10, output="done")]
    for i in range(5):
        spans.append(span("ok", f"t{i}", "search", "tool", i, 0.5, parent="r", input={"q": f"q{i}"}))
    post_trace(client, key, "ok", spans)
    assert issues(client, hdr, pid) == []


def test_detects_cycle_and_failures(client, h):
    hdr, pid, key = h.setup()
    spans = [span("cyc", "r", "agent", "agent", 0, 20, status="error", error="max steps")]
    n = 0
    for _ in range(3):
        for tool in ("plan", "act"):
            spans.append(span("cyc", f"s{n}", tool, "tool", n, 0.5, parent="r", input={"i": n}))
            n += 1
    for j in range(3):
        spans.append(span("cyc", f"f{j}", "db_query", "tool", 10 + j, 0.2, parent="r",
                          status="error", error="timeout", input={"j": j}))
    post_trace(client, key, "cyc", spans)
    types = {i["type"] for i in issues(client, hdr, pid)}
    assert {"tool_cycle", "repeated_failure", "agent_failure"} <= types
    sev = issues(client, hdr, pid)[0]["severity"]
    assert sev == "critical"  # sorted by severity


def test_issue_lifecycle_and_rbac(client, h):
    hdr, pid, key = h.setup()
    viewer = h.register("viewer@x.io")
    client.post(f"/v1/projects/{pid}/members", json={"email": "viewer@x.io", "role": "viewer"}, headers=hdr)
    spans = [span("e", "r", "agent", "agent", 0, 1, status="error", error="x")]
    post_trace(client, key, "e", spans)
    iid = issues(client, hdr, pid)[0]["id"]
    url = f"/v1/projects/{pid}/issues/{iid}"
    assert client.patch(url, json={"status": "resolved"}, headers=viewer).status_code == 403
    assert client.patch(url, json={"status": "resolved"}, headers=hdr).json()["status"] == "resolved"
    assert issues(client, hdr, pid) == []
    assert client.get(f"/v1/projects/{pid}/traces/e", headers=hdr).json()["issue_count"] == 0
    # re-analysis keeps the human decision
    post_trace(client, key, "e", spans)
    assert issues(client, hdr, pid) == []
    assert issues(client, hdr, pid, status="resolved")


def test_cycle_helper():
    assert _find_cycle(list("abababab"), 3)[1] >= 3
    assert _find_cycle(list("abcdef"), 3) is None


def test_baseline_anomaly(client, h):
    hdr, pid, key = h.setup()
    for i in range(25):
        dur = 1.0 + (i % 5) * 0.1
        post_trace(client, key, f"n{i}", [span(f"n{i}", "r", "agent", "agent", i, dur, output="ok")])
    post_trace(client, key, "slow", [span("slow", "r", "agent", "agent", 100, 60, output="ok")])
    types = {i["type"] for i in issues(client, hdr, pid)}
    assert "latency_anomaly" in types
    b = Baseline.from_rows([(1.0, 1, 0.0), (2.0, 1, 0.0), (3.0, 1, 0.0)])
    assert b.n == 3 and abs(b.stats["duration_ms"][0] - 2.0) < 1e-9
    assert Settings().anomaly_min_samples == 20


# ---- metrics / compare ---------------------------------------------------------
def seed_versions(client, key, hdr, pid):
    for model, i, o in (("gpt-4o", 2.5, 10), ("gpt-4o-mini", 0.15, 0.6)):
        client.put(f"/v1/projects/{pid}/prices", json={"model": model, "input_per_mtok": i, "output_per_mtok": o}, headers=hdr)
    for i in range(10):
        ver, fail = ("v1", i < 4) if True else None
        tid = f"a{i}"
        spans = [span(tid, "r", "agent", "agent", i, 2, status="error" if fail else "ok",
                      error="x" if fail else None, output=None if fail else "answer")]
        spans.append(span(tid, "l", "chat", "llm", i, 1, parent="r", model="gpt-4o",
                          input_tokens=1000, output_tokens=200))
        post_trace(client, key, tid, spans, prompt_version="v1")
    for i in range(10):
        tid = f"b{i}"
        spans = [span(tid, "r", "agent", "agent", i, 1, output="answer"),
                 span(tid, "l", "chat", "llm", i, 0.5, parent="r", model="gpt-4o-mini",
                      input_tokens=800, output_tokens=150)]
        post_trace(client, key, tid, spans, prompt_version="v2")


def test_metrics_dashboard(client, h):
    hdr, pid, key = h.setup()
    seed_versions(client, key, hdr, pid)
    m = client.get(f"/v1/projects/{pid}/metrics", params=WIN, headers=hdr).json()
    s = m["summary"]
    assert s["traces"] == 20 and s["errors"] == 4 and abs(s["error_rate"] - 0.2) < 1e-9
    assert s["latency_p50"] is not None and s["latency_p95"] >= s["latency_p50"]
    assert s["cost_usd"] > 0 and sum(p["traces"] for p in m["series"]) == 20
    assert {x["model"] for x in m["models"]} == {"gpt-4o", "gpt-4o-mini"}
    assert client.get(f"/v1/projects/{pid}/metrics",
                      params={"since": WIN["until"], "until": WIN["since"]},
                      headers=hdr).status_code == 422


def test_compare_versions(client, h):
    hdr, pid, key = h.setup()
    seed_versions(client, key, hdr, pid)
    r = client.get(f"/v1/projects/{pid}/compare",
                   params={**WIN, "group_by": "prompt_version", "a": "v1", "b": "v2"}, headers=hdr)
    d = r.json()
    assert {g["key"] for g in d["groups"]} == {"v1", "v2"}
    m = d["diff"]["metrics"]
    assert m["error_rate"]["a"] == 0.4 and m["error_rate"]["b"] == 0.0
    assert m["error_rate"]["better"] is True  # lower error rate is better
    assert m["avg_cost_usd"]["better"] is True
    nf = client.get(f"/v1/projects/{pid}/compare", params={**WIN, "a": "v1", "b": "zzz"}, headers=hdr)
    assert nf.status_code == 404
    bym = client.get(f"/v1/projects/{pid}/compare", params={**WIN, "group_by": "model"}, headers=hdr)
    assert {g["key"] for g in bym.json()["groups"]} == {"gpt-4o", "gpt-4o-mini"}


# ---- evals ---------------------------------------------------------------------
def test_eval_rules_run_on_ingest_and_backfill(client, h):
    hdr, pid, key = h.setup()
    base = f"/v1/projects/{pid}/evals/rules"
    for body in (
        {"name": "polite", "kind": "contains", "config": {"text": "please"}},
        {"name": "json", "kind": "json_valid"},
        {"name": "fast", "kind": "max_latency_ms", "config": {"ms": 1500}},
        {"name": "judge", "kind": "llm_judge", "config": {"criteria": "helpful"}},
    ):
        assert client.post(base, json=body, headers=hdr).status_code == 201
    assert client.post(base, json={"name": "x", "kind": "regex", "config": {"pattern": "("}},
                       headers=hdr).status_code == 422
    assert client.post(base, json={"name": "x", "kind": "contains"}, headers=hdr).status_code == 422

    post_trace(client, key, "ev", [span("ev", "r", "agent", "agent", 0, 1, output='Please wait')],
               input="help me")
    t = client.get(f"/v1/projects/{pid}/traces/ev", headers=hdr).json()
    res = {e["rule_name"]: e["passed"] for e in t["evals"]}
    assert res == {"polite": True, "json": False, "fast": True, "judge": True}

    post_trace(client, key, "ev2", [span("ev2", "r", "agent", "agent", 0, 3, output="{}")])
    client.post(f"/v1/projects/{pid}/evals/rules",
                json={"name": "cheap", "kind": "max_cost_usd", "config": {"usd": 1}}, headers=hdr)
    r = client.post(f"/v1/projects/{pid}/evals/run", json={}, headers=hdr).json()
    assert r["traces_evaluated"] == 2 and r["rules"] == 5
    summ = client.get(f"/v1/projects/{pid}/evals/summary", params=WIN, headers=hdr).json()
    fast = next(s for s in summ if s["name"] == "fast")
    assert fast["runs"] == 2 and fast["passed"] == 1 and fast["pass_rate"] == 0.5


def test_human_feedback(client, h):
    hdr, pid, key = h.setup()
    post_trace(client, key, "fb", [span("fb", "r", "agent", "agent", 0, 1, output="x")])
    url = f"/v1/projects/{pid}/traces/fb/feedback"
    client.post(url, json={"score": 0.2, "comment": "bad"}, headers=hdr)
    client.post(url, json={"score": 0.9}, headers=hdr)
    ev = client.get(f"/v1/projects/{pid}/traces/fb", headers=hdr).json()["evals"]
    assert len(ev) == 1 and ev[0]["source"] == "human" and ev[0]["passed"] is True
    assert client.post(url, json={"score": 3}, headers=hdr).status_code == 422


# ---- replay --------------------------------------------------------------------
def test_replay_with_other_model_and_prompt(client, h):
    hdr, pid, key = h.setup()
    msgs = [{"role": "system", "content": "be terse"}, {"role": "user", "content": "capital of France?"}]
    post_trace(client, key, "rp", [
        span("rp", "r", "agent", "agent", 0, 2, output="Paris"),
        span("rp", "l", "chat", "llm", 0, 1, parent="r", model="gpt-4o", input={"messages": msgs},
             output="Paris", input_tokens=20, output_tokens=2),
    ])
    r = client.post(f"/v1/projects/{pid}/traces/rp/replay",
                    json={"model": "gpt-4o-mini", "system_prompt": "be verbose"}, headers=hdr)
    d = r.json()
    assert r.status_code == 200 and d["model"] == "gpt-4o-mini" and d["changed"] is True
    assert "capital of France?" in d["new_output"] and "be verbose" in d["new_output"]
    saved = client.get(f"/v1/projects/{pid}/traces/{d['saved_trace_id']}", headers=hdr).json()
    assert "replay" in saved["tags"] and saved["meta"]["replay_of"] == "rp"
    assert saved["model"] == "gpt-4o-mini"
    nosave = client.post(f"/v1/projects/{pid}/traces/rp/replay", json={"save": False}, headers=hdr)
    assert nosave.json()["saved_trace_id"] is None
    post_trace(client, key, "nollm", [span("nollm", "r", "agent", "agent", 0, 1)])
    assert client.post(f"/v1/projects/{pid}/traces/nollm/replay", json={}, headers=hdr).status_code == 404


# ---- OTLP ----------------------------------------------------------------------
def otlp_payload():
    t0 = int(T0.timestamp() * 1e9)

    def attr(k, v):
        if isinstance(v, int):
            return {"key": k, "value": {"intValue": str(v)}}
        return {"key": k, "value": {"stringValue": v}}

    tid = "a" * 32
    return {"resourceSpans": [{
        "resource": {"attributes": [attr("service.name", "my-agent")]},
        "scopeSpans": [{"spans": [
            {"traceId": tid, "spanId": "1" * 16, "name": "run", "startTimeUnixNano": str(t0),
             "endTimeUnixNano": str(t0 + 2_000_000_000), "attributes": [attr("agentscope.prompt_version", "p7")]},
            {"traceId": tid, "spanId": "2" * 16, "parentSpanId": "1" * 16, "name": "chat gpt-4o",
             "startTimeUnixNano": str(t0), "endTimeUnixNano": str(t0 + 1_000_000_000),
             "attributes": [attr("gen_ai.operation.name", "chat"), attr("gen_ai.request.model", "gpt-4o"),
                            attr("gen_ai.usage.input_tokens", 100), attr("gen_ai.usage.output_tokens", 50)]},
            {"traceId": tid, "spanId": "3" * 16, "parentSpanId": "1" * 16, "name": "lookup",
             "startTimeUnixNano": str(t0 + 1_000_000_000), "endTimeUnixNano": str(t0 + 1_500_000_000),
             "status": {"code": 2, "message": "boom"},
             "attributes": [attr("gen_ai.operation.name", "execute_tool"), attr("gen_ai.tool.name", "lookup")]},
        ]}],
    }]}


def test_otlp_json(client, h):
    hdr, pid, key = h.setup()
    client.put(f"/v1/projects/{pid}/prices", json={"model": "gpt-4o", "input_per_mtok": 2.5, "output_per_mtok": 10}, headers=hdr)
    r = client.post("/v1/otlp/traces", json=otlp_payload(), headers={"X-API-Key": key})
    assert r.status_code == 200, r.text
    t = client.get(f"/v1/projects/{pid}/traces/{'a' * 32}", headers=hdr).json()
    assert t["span_count"] == 3 and t["prompt_version"] == "p7" and t["model"] == "gpt-4o"
    assert t["llm_calls"] == 1 and t["tool_calls"] == 1 and t["error_count"] == 1
    assert t["cost_usd"] > 0 and t["status"] == "ok"
    assert client.post("/v1/otlp/traces", content=b"{not json", headers={
        "X-API-Key": key, "content-type": "application/json"}).status_code == 400
    assert client.post("/v1/otlp/traces", json=otlp_payload()).status_code == 401


def test_otlp_protobuf(client, h):
    from google.protobuf.json_format import ParseDict
    from opentelemetry.proto.collector.trace.v1.trace_service_pb2 import ExportTraceServiceRequest

    hdr, pid, key = h.setup()
    payload = json.loads(json.dumps(otlp_payload()))
    for sp in payload["resourceSpans"][0]["scopeSpans"][0]["spans"]:
        import base64
        for k in ("traceId", "spanId", "parentSpanId"):
            if k in sp:
                sp[k] = base64.b64encode(bytes.fromhex(sp[k])).decode()
    msg = ParseDict(payload, ExportTraceServiceRequest())
    r = client.post("/v1/otlp/traces", content=msg.SerializeToString(),
                    headers={"X-API-Key": key, "content-type": "application/x-protobuf"})
    assert r.status_code == 200, r.text
    assert client.get(f"/v1/projects/{pid}/traces/{'a' * 32}", headers=hdr).json()["span_count"] == 3


# ---- queue ---------------------------------------------------------------------
def test_redis_queue_roundtrip(client, h):
    import fakeredis

    from app import queue as q

    fake = fakeredis.FakeRedis(decode_responses=True)
    rq = q.RedisQueue(fake)
    q.set_queue(rq)
    hdr, pid, key = h.setup()
    spans = [span("rq", "r", "agent", "agent", 0, 1, status="error", error="x")]
    post_trace(client, key, "rq", spans)
    assert fake.llen(q.QUEUE_KEY) == 1                       # deferred, not run inline
    assert issues(client, hdr, pid) == []
    assert rq.work_once(timeout=1) is True                    # the worker processes it
    assert [i["type"] for i in issues(client, hdr, pid)] == ["agent_failure"]
    assert new_id()
