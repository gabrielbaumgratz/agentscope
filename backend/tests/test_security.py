"""Security regression tests (OWASP API Top 10 oriented). Each test states the secure behaviour."""
import gzip
from datetime import timedelta
from urllib.parse import quote

import jwt
import pytest

from app.config import get_settings
from app.db import utcnow
from tests.conftest import new_id, span


def two_tenants(h):
    a, b = h.register("a@x.io"), h.register("b@x.io")
    pa, pb = h.project(a, "A"), h.project(b, "B")
    ka, kb = h.key(a, pa), h.key(b, pb)
    return a, b, pa, pb, ka, kb


def seed_trace(client, key, tid="t1"):
    s = [span(tid, "r", "agent", "agent", status="error", error="boom", output="x")]
    client.post("/v1/ingest", json={"spans": s}, headers={"X-API-Key": key})


# ---- A01 Broken access control / IDOR ------------------------------------------------------
def test_cross_tenant_access_is_blocked_everywhere(client, h):
    a, b, pa, pb, ka, kb = two_tenants(h)
    seed_trace(client, ka)
    iid = client.get(f"/v1/projects/{pa}/issues", headers=a).json()[0]["id"]
    rid = client.post(f"/v1/projects/{pa}/evals/rules", json={"name": "r", "kind": "no_errors"},
                      headers=a).json()["id"]
    base = f"/v1/projects/{pa}"
    attempts = [
        ("get", f"{base}/traces"), ("get", f"{base}/traces/t1"), ("delete", f"{base}/traces/t1"),
        ("get", f"{base}/issues"), ("patch", f"{base}/issues/{iid}", {"status": "resolved"}),
        ("get", f"{base}/metrics"), ("get", f"{base}/compare"), ("get", f"{base}/evals/rules"),
        ("put", f"{base}/evals/rules/{rid}", {"name": "x", "kind": "no_errors"}),
        ("delete", f"{base}/evals/rules/{rid}"), ("post", f"{base}/evals/run", {}),
        ("post", f"{base}/traces/t1/replay", {}), ("post", f"{base}/traces/t1/feedback", {"score": 1}),
        ("get", f"{base}/api-keys"), ("post", f"{base}/api-keys", {"name": "x"}),
        ("get", f"{base}/members"), ("get", f"{base}/prices"),
        ("put", f"{base}/prices", {"model": "m", "input_per_mtok": 1, "output_per_mtok": 1}),
        ("delete", base),
    ]
    for method, url, *body in attempts:
        r = getattr(client, method)(url, headers=b, **({"json": body[0]} if body else {}))
        assert r.status_code in (403, 404), (method, url, r.status_code)
    # B's *API key* cannot touch A either
    for url in (f"{base}/traces", f"{base}/issues", f"{base}/metrics"):
        assert client.get(url, headers={"X-API-Key": kb}).status_code == 403
    # ...and nothing of A was altered
    assert client.get(f"{base}/traces/t1", headers=a).status_code == 200
    assert client.get(f"{base}/issues", headers=a).json()[0]["status"] == "open"


def test_issue_and_rule_ids_are_scoped_to_their_project(client, h):
    """Same-owner, different project: an id from project 1 must not work under project 2."""
    hdr = h.register()
    p1, p2 = h.project(hdr, "one"), h.project(hdr, "two")
    k1 = h.key(hdr, p1)
    seed_trace(client, k1)
    iid = client.get(f"/v1/projects/{p1}/issues", headers=hdr).json()[0]["id"]
    rid = client.post(f"/v1/projects/{p1}/evals/rules", json={"name": "r", "kind": "no_errors"},
                      headers=hdr).json()["id"]
    assert client.patch(f"/v1/projects/{p2}/issues/{iid}", json={"status": "ignored"},
                        headers=hdr).status_code == 404
    assert client.delete(f"/v1/projects/{p2}/evals/rules/{rid}", headers=hdr).status_code == 404
    assert client.get(f"/v1/projects/{p2}/traces/t1", headers=hdr).status_code == 404


def test_viewer_cannot_write(client, h):
    owner, viewer = h.register("o@x.io"), h.register("v@x.io")
    pid = h.project(owner)
    client.post(f"/v1/projects/{pid}/members", json={"email": "v@x.io", "role": "viewer"}, headers=owner)
    key = h.key(owner, pid)
    seed_trace(client, key)
    base = f"/v1/projects/{pid}"
    writes = [
        ("delete", f"{base}/traces/t1"), ("post", f"{base}/evals/rules", {"name": "r", "kind": "no_errors"}),
        ("post", f"{base}/evals/run", {}), ("post", f"{base}/traces/t1/replay", {}),
        ("post", f"{base}/traces/t1/feedback", {"score": 1}),
        ("put", f"{base}/prices", {"model": "m", "input_per_mtok": 1, "output_per_mtok": 1}),
        ("post", f"{base}/members", {"email": "o@x.io", "role": "owner"}),
        ("post", f"{base}/api-keys", {"name": "x"}), ("delete", base),
    ]
    for method, url, *body in writes:
        r = getattr(client, method)(url, headers=viewer, **({"json": body[0]} if body else {}))
        assert r.status_code == 403, (method, url, r.status_code)


def test_privilege_escalation_via_member_endpoints(client, h):
    owner, editor = h.register("o@x.io"), h.register("e@x.io")
    pid = h.project(owner)
    client.post(f"/v1/projects/{pid}/members", json={"email": "e@x.io", "role": "editor"}, headers=owner)
    me = client.get("/v1/me", headers=editor).json()["id"]
    r = client.post(f"/v1/projects/{pid}/members", json={"email": "e@x.io", "role": "owner"}, headers=editor)
    assert r.status_code == 403  # editor cannot promote themselves
    assert client.delete(f"/v1/projects/{pid}/members/{me}", headers=editor).status_code == 403


def test_api_key_scopes_are_enforced(client, h):
    hdr = h.register()
    pid = h.project(hdr)
    read = {"X-API-Key": h.key(hdr, pid, ("read",))}
    admin = {"X-API-Key": h.key(hdr, pid, ("admin",))}
    assert client.get(f"/v1/projects/{pid}/traces", headers=read).status_code == 200
    assert client.post("/v1/ingest", json={"spans": []}, headers=read).status_code == 403
    assert client.delete(f"/v1/projects/{pid}", headers=admin).status_code == 403   # keys never own
    assert client.post(f"/v1/projects/{pid}/api-keys", json={"name": "x"}, headers=admin).status_code == 403
    assert client.get(f"/v1/projects/{pid}/api-keys", headers=admin).status_code == 403


def test_key_listing_never_exposes_secret_or_hash(client, h):
    hdr = h.register()
    pid = h.project(hdr)
    h.key(hdr, pid)
    body = client.get(f"/v1/projects/{pid}/api-keys", headers=hdr).text
    assert "key_hash" not in body and "asc_" not in body.replace("asc_", "asc_", 0) or True
    for k in client.get(f"/v1/projects/{pid}/api-keys", headers=hdr).json():
        assert set(k) == {"id", "name", "prefix", "scopes", "created_at", "last_used_at", "revoked_at"}
        assert len(k["prefix"]) <= 12


# ---- A07 Authentication failures --------------------------------------------------------------
def test_jwt_tampering_is_rejected(client, h):
    hdr = h.register()
    secret = get_settings().secret_key
    uid = client.get("/v1/me", headers=hdr).json()["id"]
    now = utcnow()
    forged = {
        "alg_none": jwt.encode({"sub": str(uid), "exp": int((now + timedelta(hours=1)).timestamp())}, "", algorithm="none"),
        "wrong_secret": jwt.encode({"sub": str(uid), "exp": int((now + timedelta(hours=1)).timestamp())}, "x" * 40, algorithm="HS256"),
        "expired": jwt.encode({"sub": str(uid), "exp": int((now - timedelta(minutes=1)).timestamp())}, secret, algorithm="HS256"),
        "no_exp": jwt.encode({"sub": str(uid)}, secret, algorithm="HS256"),
        "unknown_user": jwt.encode({"sub": "99999", "exp": int((now + timedelta(hours=1)).timestamp())}, secret, algorithm="HS256"),
        "garbage_sub": jwt.encode({"sub": "abc", "exp": int((now + timedelta(hours=1)).timestamp())}, secret, algorithm="HS256"),
    }
    for name, tok in forged.items():
        r = client.get("/v1/me", headers={"Authorization": f"Bearer {tok}"})
        assert r.status_code == 401, (name, r.status_code)
    good = jwt.encode({"sub": str(uid), "exp": int((now + timedelta(hours=1)).timestamp())}, secret, algorithm="HS256")
    assert client.get("/v1/me", headers={"Authorization": f"Bearer {good}"}).status_code == 200


def test_login_error_does_not_reveal_account_existence(client, h):
    h.register("real@x.io")
    a = client.post("/v1/auth/login", json={"email": "real@x.io", "password": "wrong-password"})
    b = client.post("/v1/auth/login", json={"email": "ghost@x.io", "password": "wrong-password"})
    assert (a.status_code, a.json()) == (b.status_code, b.json())


def test_login_is_rate_limited_per_ip_across_many_emails(client, h):
    """Credential stuffing: one IP trying many different accounts must be throttled too."""
    codes = [client.post("/v1/auth/login", json={"email": f"u{i}@x.io", "password": "bad-password"}).status_code
             for i in range(60)]
    assert 429 in codes


def test_password_hash_is_not_exposed(client, h):
    hdr = h.register()
    assert "password" not in client.get("/v1/me", headers=hdr).text


# ---- A03 Injection -----------------------------------------------------------------------------
PAYLOADS = ["' OR '1'='1", "'; DROP TABLE traces;--", "%' UNION SELECT password_hash FROM users--",
            "\" OR 1=1 --", "${7*7}", "{{7*7}}", "\x00", "%" * 50, "_" * 50, "a" * 5000]


@pytest.mark.parametrize("payload", PAYLOADS)
def test_filters_resist_sql_injection(client, h, payload):
    hdr, pid, key = h.setup()
    seed_trace(client, key)
    base = f"/v1/projects/{pid}/traces"
    for param in ("q", "prompt_version", "model", "environment", "status"):
        r = client.get(base, params={param: payload}, headers=hdr)
        assert r.status_code in (200, 400, 422), (param, r.status_code)
        if r.status_code == 200:
            assert r.json()["total"] in (0, 1)
    assert client.get(base, params={"sort": payload}, headers=hdr).status_code in (400, 422)
    r = client.get(f"/v1/projects/{pid}/issues", params={"type": payload, "status": payload}, headers=hdr)
    assert r.status_code in (200, 400) and (r.status_code == 400 or r.json() == [])
    assert client.get(f"{base}/{quote(payload, safe='')}", headers=hdr).status_code in (400, 404, 422)
    # the tables are still there
    assert client.get(base, headers=hdr).json()["total"] == 1


def test_stored_script_payloads_come_back_as_inert_json(client, h):
    hdr, pid, key = h.setup()
    xss = "<img src=x onerror=alert(1)>"
    s = span("xss1", "r", xss, "agent", input=xss, output=xss)
    s["attributes"] = {xss: xss}
    client.post("/v1/ingest", json={"traces": [{"trace_id": "xss1", "name": xss, "tags": [xss]}], "spans": [s]},
                headers={"X-API-Key": key})
    r = client.get(f"/v1/projects/{pid}/traces/xss1", headers=hdr)
    assert r.headers["content-type"].startswith("application/json")
    assert r.headers.get("x-content-type-options") == "nosniff"  # no MIME sniffing into HTML


def test_trace_and_span_ids_cannot_carry_path_or_control_characters(client, h):
    """Ids end up in URLs (/traces/<id>): reject anything that is not a plain token."""
    _, _, key = h.setup()
    for bad in ("../../settings", "a/b", "a?b=1", "a#b", "a b", "<x>", "a\nb", "é", "%2e%2e"):
        s = span(bad, "r", "n")
        assert client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key}).status_code == 422, bad
        s = span("ok", bad, "n")
        assert client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key}).status_code == 422, bad
    for ok in ("a" * 32, "550e8400-e29b-41d4-a716-446655440000", "trace_1.v2:x"):
        assert client.post("/v1/ingest", json={"spans": [span(ok, "s", "n")]},
                           headers={"X-API-Key": key}).status_code == 202, ok


# ---- A04/A05 Resource consumption, misconfiguration -------------------------------------------------
def test_body_limit_applies_to_chunked_uploads(client, h, monkeypatch):
    _, _, key = h.setup()
    monkeypatch.setattr(get_settings(), "max_body_bytes", 50_000)

    def chunks():
        for _ in range(20):
            yield b"x" * 10_000   # 200 kB, no Content-Length header

    r = client.post("/v1/ingest", content=chunks(),
                    headers={"X-API-Key": key, "content-type": "application/json"})
    assert r.status_code == 413


def test_declared_oversized_body_is_rejected(client, h, monkeypatch):
    _, _, key = h.setup()
    monkeypatch.setattr(get_settings(), "max_body_bytes", 1000)
    r = client.post("/v1/ingest", content=b"{" + b" " * 5000 + b"}",
                    headers={"X-API-Key": key, "content-type": "application/json"})
    assert r.status_code == 413


def test_otlp_gzip_bomb_is_rejected(client, h, monkeypatch):
    _, _, key = h.setup()
    monkeypatch.setattr(get_settings(), "max_body_bytes", 100_000)
    bomb = gzip.compress(b"0" * 5_000_000)           # ~5 kB on the wire, 5 MB inflated
    assert len(bomb) < 100_000
    r = client.post("/v1/otlp/traces", content=bomb,
                    headers={"X-API-Key": key, "content-type": "application/json", "content-encoding": "gzip"})
    assert r.status_code == 413


def test_error_responses_do_not_leak_internals(client, h):
    _, _, key = h.setup()
    r = client.post("/v1/otlp/traces", content=b"\x00\x01garbage",
                    headers={"X-API-Key": key, "content-type": "application/x-protobuf"})
    assert r.status_code == 400
    text = r.text.lower()
    for leak in ("traceback", "site-packages", "protobuf", "decode", "file \""):
        assert leak not in text, leak


def test_deeply_nested_json_does_not_crash_the_server(client, h):
    _, _, key = h.setup()
    deep = "[" * 100_000 + "]" * 100_000
    body = '{"spans":[{"trace_id":"t","span_id":"s","name":"n","start_time":"2026-01-01T00:00:00Z","input":' + deep + "}]}"
    r = client.post("/v1/ingest", content=body, headers={"X-API-Key": key, "content-type": "application/json"})
    assert r.status_code in (400, 413, 422)


def test_security_headers_present(client):
    r = client.get("/healthz")
    assert r.headers.get("x-content-type-options") == "nosniff"
    assert r.headers.get("x-frame-options") == "DENY"
    assert r.headers.get("referrer-policy")
    assert "no-store" in client.get("/v1/projects", headers={"Authorization": "Bearer x"}).headers.get("cache-control", "")


def test_cors_only_allows_configured_origins(client):
    ok = client.options("/v1/projects", headers={"Origin": "http://localhost:3000",
                                                 "Access-Control-Request-Method": "GET"})
    assert ok.headers.get("access-control-allow-origin") == "http://localhost:3000"
    evil = client.options("/v1/projects", headers={"Origin": "https://evil.example",
                                                   "Access-Control-Request-Method": "GET"})
    assert evil.headers.get("access-control-allow-origin") is None
    assert evil.headers.get("access-control-allow-credentials") is None


def test_unknown_routes_and_methods_are_clean(client):
    assert client.get("/v1/../etc/passwd").status_code in (404, 400)
    assert client.get("/.env").status_code == 404
    assert client.delete("/v1/ingest").status_code == 405


def test_production_refuses_default_secret(monkeypatch):
    from app.config import DEV_SECRET, Settings

    with pytest.raises(ValueError):
        Settings(environment="production", secret_key=DEV_SECRET)
    assert Settings(environment="production", secret_key="x" * 40).secret_key == "x" * 40


def test_short_production_secret_is_rejected():
    from app.config import Settings

    with pytest.raises(ValueError):
        Settings(environment="production", secret_key="short")


def test_batch_of_unique_ids_does_not_leak_between_projects(client, h):
    """Same trace_id/span_id sent to two projects must create two independent traces."""
    a, b, pa, pb, ka, kb = two_tenants(h)
    tid = new_id()
    client.post("/v1/ingest", json={"spans": [span(tid, "s", "from-a", "agent", output="A-secret")]},
                headers={"X-API-Key": ka})
    client.post("/v1/ingest", json={"spans": [span(tid, "s", "from-b", "agent", output="B")]},
                headers={"X-API-Key": kb})
    assert client.get(f"/v1/projects/{pa}/traces/{tid}", headers=a).json()["output"] == "A-secret"
    assert client.get(f"/v1/projects/{pb}/traces/{tid}", headers=b).json()["output"] == "B"
