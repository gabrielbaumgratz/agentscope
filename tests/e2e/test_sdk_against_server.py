"""End-to-end: the real Python SDK -> a real uvicorn server -> SQLite -> read API.

Run from the repo root with the backend virtualenv:
    PYTHONPATH=backend:sdk/python python -m pytest tests/e2e
"""
import os
import socket
import tempfile
import threading
import time

os.environ["AGENTSCOPE_ENVIRONMENT"] = "test"
os.environ["AGENTSCOPE_DATABASE_URL"] = f"sqlite:///{tempfile.mkdtemp()}/e2e.db"
os.environ["AGENTSCOPE_SECRET_KEY"] = "e2e-secret-key-at-least-32-bytes-long!!"

import httpx  # noqa: E402
import pytest  # noqa: E402
import uvicorn  # noqa: E402

import agentscope  # noqa: E402
from app.main import create_app  # noqa: E402


@pytest.fixture(scope="module")
def server():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        port = s.getsockname()[1]
    srv = uvicorn.Server(uvicorn.Config(create_app(), host="127.0.0.1", port=port, log_level="warning"))
    t = threading.Thread(target=srv.run, daemon=True)
    t.start()
    base = f"http://127.0.0.1:{port}"
    for _ in range(100):
        try:
            if httpx.get(f"{base}/healthz").status_code == 200:
                break
        except httpx.HTTPError:
            time.sleep(0.1)
    yield base
    srv.should_exit = True
    t.join(timeout=5)


def test_sdk_to_dashboard_api(server):
    c = httpx.Client(base_url=server)
    tok = c.post("/v1/auth/register", json={"email": "e2e@x.io", "password": "password-123"}).json()["access_token"]
    auth = {"Authorization": f"Bearer {tok}"}
    pid = c.post("/v1/projects", json={"name": "e2e"}, headers=auth).json()["id"]
    key = c.post(f"/v1/projects/{pid}/api-keys", json={"name": "sdk", "scopes": ["ingest"]}, headers=auth).json()["key"]
    c.post(f"/v1/projects/{pid}/evals/rules", json={"name": "has-answer", "kind": "contains", "config": {"text": "answer"}}, headers=auth)

    c.put(f"/v1/projects/{pid}/prices", json={"model": "gpt-4o", "input_per_mtok": 2.5, "output_per_mtok": 10}, headers=auth)
    agentscope.init(api_key=key, endpoint=server, environment="e2e", prompt_version="v1", flush_interval=0.1)

    @agentscope.tool()
    def lookup(q):
        return "nothing useful"

    @agentscope.observe(name="support-agent")
    def agent(question):
        for _ in range(4):  # a stuck agent: same call over and over
            lookup(q=question)
        with agentscope.span("chat", "llm", input={"messages": [{"role": "user", "content": question}]}) as s:
            s.set_usage(1200, 300, model="gpt-4o")
            s.set_output("final answer")
        return "final answer"

    agent("where is my order?")
    assert agentscope.flush(timeout=10)

    page = c.get(f"/v1/projects/{pid}/traces", headers=auth).json()
    assert page["total"] == 1
    t = c.get(f"/v1/projects/{pid}/traces/{page['items'][0]['trace_id']}", headers=auth).json()
    assert t["name"] == "support-agent" and t["status"] == "ok"
    assert t["tool_calls"] == 4 and t["llm_calls"] == 1 and t["prompt_version"] == "v1"
    assert t["cost_usd"] == pytest.approx((1200 * 2.5 + 300 * 10) / 1e6)
    assert [i["type"] for i in t["issues"]] == ["tool_loop"]          # detected from SDK data
    assert t["evals"][0]["passed"] is True                              # eval ran automatically

    # replay what the SDK captured
    rp = c.post(f"/v1/projects/{pid}/traces/{t['trace_id']}/replay", json={"model": "gpt-4o-mini"}, headers=auth)
    assert rp.status_code == 200 and rp.json()["model"] == "gpt-4o-mini"
    # an ingest-only key can't read data
    assert c.get(f"/v1/projects/{pid}/traces", headers={"X-API-Key": key}).status_code == 403
