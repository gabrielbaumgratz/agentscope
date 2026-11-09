from tests.conftest import new_id, span


def test_ingest_builds_trace_aggregates(client, h):
    hdr, pid, key = h.setup()
    client.put(f"/v1/projects/{pid}/prices", json={"model": "gpt-4o", "input_per_mtok": 2.5, "output_per_mtok": 10}, headers=hdr)
    api = {"Authorization": f"Bearer {key}"}
    tid = new_id()
    batch = {
        "traces": [{"trace_id": tid, "prompt_version": "v1", "environment": "prod", "tags": ["a"]}],
        "spans": [
            span(tid, "root", "support-agent", "agent", 0, 5, input="hi", output="hello"),
            span(
                tid, "l1", "chat", "llm", 0.1, 2, parent="root", model="gpt-4o",
                input_tokens=1000, output_tokens=500,
                input={"messages": [{"role": "user", "content": "hi"}]},
            ),
            span(tid, "t1", "search", "tool", 2.2, 1, parent="root", input={"q": "x"}, output="r"),
        ],
    }
    r = client.post("/v1/ingest", json=batch, headers=api)
    assert r.status_code == 202 and r.json()["accepted_spans"] == 3
    t = client.get(f"/v1/projects/{pid}/traces/{tid}", headers=hdr).json()
    assert t["status"] == "ok" and t["name"] == "support-agent"
    assert t["span_count"] == 3 and t["llm_calls"] == 1 and t["tool_calls"] == 1
    assert t["input_tokens"] == 1000 and t["output_tokens"] == 500
    assert abs(t["cost_usd"] - (1000 * 2.5 + 500 * 10) / 1e6) < 1e-9  # gpt-4o pricing
    assert t["duration_ms"] == 5000 and t["model"] == "gpt-4o"
    assert t["prompt_version"] == "v1" and t["input"] == "hi" and t["output"] == "hello"


def test_ingest_idempotent_and_streaming_updates(client, h):
    hdr, pid, key = h.setup()
    api = {"Authorization": f"Bearer {key}"}
    tid = new_id()
    start = span(tid, "root", "agent", "agent", 0, 0, status="running")
    start["end_time"] = None
    client.post("/v1/ingest", json={"spans": [start]}, headers=api)
    url = f"/v1/projects/{pid}/traces/{tid}"
    assert client.get(url, headers=hdr).json()["status"] == "running"
    done = span(tid, "root", "agent", "agent", 0, 3, output="done")
    for _ in range(2):  # re-sending is safe
        client.post("/v1/ingest", json={"spans": [done]}, headers=api)
    t = client.get(url, headers=hdr).json()
    assert t["status"] == "ok" and t["span_count"] == 1 and t["duration_ms"] == 3000
    client.post("/v1/ingest", json={"spans": [start]}, headers=api)  # late event must not regress
    assert client.get(url, headers=hdr).json()["status"] == "ok"


def test_error_root_marks_trace_error(client, h):
    hdr, pid, key = h.setup()
    tid = new_id()
    s = span(tid, "root", "agent", "agent", 0, 1, status="error", error="boom")
    client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key})
    t = client.get(f"/v1/projects/{pid}/traces/{tid}", headers=hdr).json()
    assert t["status"] == "error" and t["error_count"] == 1


def test_validation_and_limits(client, h):
    _, _, key = h.setup()
    api = {"X-API-Key": key}
    bad = span("t", "s", "n")
    bad["kind"] = "nonsense"
    assert client.post("/v1/ingest", json={"spans": [bad]}, headers=api).status_code == 422
    many = [span("t", f"s{i}", "n") for i in range(501)]
    assert client.post("/v1/ingest", json={"spans": many}, headers=api).status_code == 413
    assert client.post("/v1/ingest", json={"spans": []}).status_code == 401


def test_large_payload_truncated(client, h):
    hdr, pid, key = h.setup()
    tid = new_id()
    s = span(tid, "r", "agent", "agent", output="x" * 50_000)
    client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key})
    out = client.get(f"/v1/projects/{pid}/traces/{tid}", headers=hdr).json()["spans"][0]["output"]
    assert len(out) < 21_000 and "truncated" in out


def test_trace_listing_filters_and_delete(client, h):
    hdr, pid, key = h.setup()
    api = {"X-API-Key": key}
    for i, ver in enumerate(["v1", "v1", "v2"]):
        tid = f"t{i}"
        client.post(
            "/v1/ingest",
            json={
                "traces": [{"trace_id": tid, "prompt_version": ver}],
                "spans": [span(tid, "r", f"run-{i}", "agent", i, i + 1)],
            },
            headers=api,
        )
    base = f"/v1/projects/{pid}/traces"
    assert client.get(base, headers=hdr).json()["total"] == 3
    assert client.get(base, params={"prompt_version": "v2"}, headers=hdr).json()["total"] == 1
    assert client.get(base, params={"q": "run-1"}, headers=hdr).json()["total"] == 1
    top = client.get(base, params={"sort": "duration_ms", "limit": 1}, headers=hdr).json()
    assert top["items"][0]["trace_id"] == "t2"
    assert client.get(base, params={"sort": "bogus"}, headers=hdr).status_code == 422
    assert client.delete(f"{base}/t0", headers=hdr).status_code == 204
    assert client.get(f"{base}/t0", headers=hdr).status_code == 404


def test_cross_tenant_trace_ids_do_not_collide(client, h):
    a = h.register("a@x.io")
    b = h.register("b@x.io")
    pa, pb = h.project(a), h.project(b)
    ka, kb = h.key(a, pa), h.key(b, pb)
    for k in (ka, kb):
        body = {"spans": [span("same", "s", "n", "agent")]}
        client.post("/v1/ingest", json=body, headers={"X-API-Key": k})
    assert client.get(f"/v1/projects/{pa}/traces", headers=a).json()["total"] == 1
    assert client.get(f"/v1/projects/{pb}/traces", headers=b).json()["total"] == 1


def test_custom_price_override(client, h):
    hdr, pid, key = h.setup()
    price = {"model": "my-model", "input_per_mtok": 10, "output_per_mtok": 20}
    client.put(f"/v1/projects/{pid}/prices", json=price, headers=hdr)
    s = span("tp", "l", "chat", "llm", model="my-model",
             input_tokens=1_000_000, output_tokens=1_000_000)
    client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key})
    assert client.get(f"/v1/projects/{pid}/traces/tp", headers=hdr).json()["cost_usd"] == 30.0


def test_no_built_in_prices_cost_is_zero_until_a_price_is_set(client, h):
    hdr, pid, key = h.setup()
    s = span("np", "l", "chat", "llm", model="gpt-4o", input_tokens=1_000_000, output_tokens=1_000_000)
    client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key})
    url = f"/v1/projects/{pid}/traces/np"
    assert client.get(url, headers=hdr).json()["cost_usd"] == 0
    listing = client.get(f"/v1/projects/{pid}/prices", headers=hdr).json()
    assert listing["prices"] == [] and listing["unpriced"] == [{"model": "gpt-4o", "calls": 1, "tokens": 2_000_000}]
    r = client.put(f"/v1/projects/{pid}/prices", json={"model": "gpt-4o", "input_per_mtok": 2, "output_per_mtok": 8}, headers=hdr)
    assert r.json()["recomputed_spans"] == 1                       # past calls get their cost
    assert client.get(url, headers=hdr).json()["cost_usd"] == 10.0
    assert client.get(f"/v1/projects/{pid}/prices", headers=hdr).json()["unpriced"] == []


def test_price_covers_dated_model_variants_and_user_cost_is_kept(client, h):
    hdr, pid, key = h.setup()
    client.put(f"/v1/projects/{pid}/prices", json={"model": "gpt-4o", "input_per_mtok": 1, "output_per_mtok": 1}, headers=hdr)
    spans = [span("v", "a", "chat", "llm", model="gpt-4o-2024-08-06", input_tokens=1_000_000, output_tokens=0),
             span("v", "b", "chat", "llm", model="gpt-4o", input_tokens=1_000_000, output_tokens=0, cost_usd=7.0)]
    client.post("/v1/ingest", json={"spans": spans}, headers={"X-API-Key": key})
    assert client.get(f"/v1/projects/{pid}/traces/v", headers=hdr).json()["cost_usd"] == 8.0   # 1 (dated variant) + 7 (SDK-reported)


def test_prices_can_be_removed_and_are_validated(client, h):
    hdr, pid, _ = h.setup()
    url = f"/v1/projects/{pid}/prices"
    assert client.put(url, json={"model": "m", "input_per_mtok": -1, "output_per_mtok": 1}, headers=hdr).status_code == 422
    assert client.put(url, json={"model": "", "input_per_mtok": 1, "output_per_mtok": 1}, headers=hdr).status_code == 422
    client.put(url, json={"model": "m", "input_per_mtok": 1, "output_per_mtok": 1}, headers=hdr)
    assert client.delete(url, params={"model": "m"}, headers=hdr).status_code == 204
    assert client.delete(url, params={"model": "m"}, headers=hdr).status_code == 404
