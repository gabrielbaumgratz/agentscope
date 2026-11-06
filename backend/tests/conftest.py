import os

os.environ["AGENTSCOPE_ENVIRONMENT"] = "test"
TEST_DB = os.environ.get("AGENTSCOPE_TEST_DATABASE_URL") or "sqlite://"
os.environ["AGENTSCOPE_DATABASE_URL"] = TEST_DB
os.environ["AGENTSCOPE_SECRET_KEY"] = "test-secret-key-at-least-32-bytes-long!"

import uuid  # noqa: E402
from datetime import UTC, datetime, timedelta  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import queue as queue_mod  # noqa: E402
from app.db import Base, get_engine, init_engine  # noqa: E402
from app.main import create_app  # noqa: E402
from app.ratelimit import login_limiter  # noqa: E402


@pytest.fixture()
def client():
    init_engine(TEST_DB)
    Base.metadata.drop_all(get_engine())  # clean slate per test (matters for a shared Postgres)
    Base.metadata.create_all(get_engine())
    queue_mod.set_queue(queue_mod.InlineQueue())
    login_limiter.reset()
    return TestClient(create_app())


class Helper:
    def __init__(self, client: TestClient):
        self.c = client

    def register(self, email="dev@example.com", password="correct-horse-1"):
        r = self.c.post("/v1/auth/register", json={"email": email, "password": password})
        assert r.status_code == 201, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}

    def project(self, headers, name="demo"):
        r = self.c.post("/v1/projects", json={"name": name}, headers=headers)
        assert r.status_code == 201, r.text
        return r.json()["id"]

    def key(self, headers, pid, scopes=("ingest", "read", "admin")):
        r = self.c.post(
            f"/v1/projects/{pid}/api-keys",
            json={"name": "k", "scopes": list(scopes)},
            headers=headers,
        )
        assert r.status_code == 201, r.text
        return r.json()["key"]

    def setup(self):
        h = self.register()
        pid = self.project(h)
        return h, pid, self.key(h, pid)


@pytest.fixture()
def h(client):
    return Helper(client)


T0 = datetime(2026, 1, 1, 12, 0, 0, tzinfo=UTC)


def span(trace_id, span_id, name, kind="custom", start=0.0, dur=1.0, parent=None, **kw):
    """Build an ingest span payload. start/dur are seconds relative to T0."""
    d = {
        "trace_id": trace_id,
        "span_id": span_id,
        "name": name,
        "kind": kind,
        "parent_span_id": parent,
        "start_time": (T0 + timedelta(seconds=start)).isoformat(),
        "end_time": (T0 + timedelta(seconds=start + dur)).isoformat(),
    }
    d.update(kw)
    return d


def new_id():
    return uuid.uuid4().hex[:16]
