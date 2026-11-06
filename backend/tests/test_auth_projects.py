def test_register_login_me(client, h):
    hdr = h.register()
    assert client.get("/v1/me", headers=hdr).json()["email"] == "dev@example.com"
    ok = {"email": "dev@example.com", "password": "correct-horse-1"}
    assert client.post("/v1/auth/login", json=ok).status_code == 200
    bad = {"email": "dev@example.com", "password": "nope"}
    assert client.post("/v1/auth/login", json=bad).status_code == 401
    ghost = {"email": "ghost@example.com", "password": "x"}
    assert client.post("/v1/auth/login", json=ghost).status_code == 401


def test_register_validation_and_duplicate(client, h):
    h.register()
    dup = client.post(
        "/v1/auth/register", json={"email": "DEV@example.com", "password": "correct-horse-1"}
    )
    assert dup.status_code == 409
    r = client.post("/v1/auth/register", json={"email": "bad", "password": "correct-horse-1"})
    assert r.status_code == 422
    assert client.post(
        "/v1/auth/register", json={"email": "a@b.co", "password": "short"}
    ).status_code == 422


def test_login_rate_limited(client, h):
    h.register()
    body = {"email": "dev@example.com", "password": "bad"}
    codes = [client.post("/v1/auth/login", json=body).status_code for _ in range(12)]
    assert codes[:10] == [401] * 10 and codes[-1] == 429


def test_requires_auth(client):
    assert client.get("/v1/projects").status_code == 401
    assert client.get("/v1/me", headers={"Authorization": "Bearer garbage"}).status_code == 401


def test_project_isolation(client, h):
    a = h.register("a@x.io")
    b = h.register("b@x.io")
    pid = h.project(a)
    assert client.get(f"/v1/projects/{pid}", headers=b).status_code == 404
    assert client.get(f"/v1/projects/{pid}/traces", headers=b).status_code == 404
    assert client.get("/v1/projects", headers=b).json() == []


def test_roles(client, h):
    owner = h.register("o@x.io")
    viewer = h.register("v@x.io")
    pid = h.project(owner)
    r = client.post(
        f"/v1/projects/{pid}/members", json={"email": "v@x.io", "role": "viewer"}, headers=owner
    )
    assert r.status_code == 201
    assert client.get(f"/v1/projects/{pid}/traces", headers=viewer).status_code == 200
    r = client.post(f"/v1/projects/{pid}/api-keys", json={"name": "x"}, headers=viewer)
    assert r.status_code == 403
    assert client.delete(f"/v1/projects/{pid}", headers=viewer).status_code == 403
    me = client.get("/v1/me", headers=owner).json()["id"]
    assert client.delete(f"/v1/projects/{pid}/members/{me}", headers=owner).status_code == 409


def test_api_key_lifecycle_and_scopes(client, h):
    hdr = h.register()
    pid = h.project(hdr)
    r = client.post(
        f"/v1/projects/{pid}/api-keys", json={"name": "ci", "scopes": ["ingest"]}, headers=hdr
    )
    key, kid = r.json()["key"], r.json()["id"]
    assert key.startswith("asc_")
    assert "key" not in client.get(f"/v1/projects/{pid}/api-keys", headers=hdr).json()[0]
    ing = {"Authorization": f"Bearer {key}"}
    assert client.post("/v1/ingest", json={"spans": []}, headers=ing).status_code == 202
    assert client.get(f"/v1/projects/{pid}/traces", headers=ing).status_code == 403
    r = client.post(f"/v1/projects/{pid}/api-keys", json={"name": "x"}, headers=ing)
    assert r.status_code in (401, 403)
    assert client.delete(f"/v1/projects/{pid}/api-keys/{kid}", headers=hdr).status_code == 204
    assert client.post("/v1/ingest", json={"spans": []}, headers=ing).status_code == 401
    assert client.post("/v1/ingest", json={"spans": []}, headers=hdr).status_code == 401


def test_key_bound_to_its_project(client, h):
    hdr = h.register()
    p1, p2 = h.project(hdr, "one"), h.project(hdr, "two")
    k1 = h.key(hdr, p1)
    assert client.get(f"/v1/projects/{p2}/traces", headers={"X-API-Key": k1}).status_code == 403
    assert client.get(f"/v1/projects/{p1}/traces", headers={"X-API-Key": k1}).status_code == 200


def test_delete_project_cascades_everything(client, h):
    from sqlalchemy import func, select

    from app.db import session_factory
    from app.models import ApiKey, EvalRule, Issue, Span, Trace
    from tests.conftest import span

    hdr, pid, key = h.setup()
    client.post(f"/v1/projects/{pid}/evals/rules",
                json={"name": "r", "kind": "no_errors"}, headers=hdr)
    s = span("t1", "r", "agent", "agent", status="error", error="x")
    client.post("/v1/ingest", json={"spans": [s]}, headers={"X-API-Key": key})
    assert client.delete(f"/v1/projects/{pid}", headers=hdr).status_code == 204
    with session_factory()() as db:
        for model in (Trace, Span, Issue, EvalRule, ApiKey):
            assert db.scalar(select(func.count()).select_from(model)) == 0, model
    assert client.get(f"/v1/projects/{pid}", headers=hdr).status_code == 404
