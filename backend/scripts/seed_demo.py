"""Populate a running AgentScope server with realistic demo data (through the public API).

    python scripts/seed_demo.py --url http://localhost:8000 [--traces 400]

Creates demo@agentscope.dev / demo-password, a project, API key, prices, eval rules, and a week of
traces across three prompt versions with loops, failures and a latency regression.
"""
import argparse
import random
import uuid
from datetime import UTC, datetime, timedelta

import httpx

EMAIL, PASSWORD = "demo@agentscope.dev", "demo-password"
QUESTIONS = [
    "Where is my order #{n}?", "Cancel my subscription", "Refund for invoice {n}",
    "Reset my password", "Upgrade me to the Pro plan", "Why was I charged twice?",
    "Change the shipping address on #{n}", "Do you ship to Portugal?",
]
TOOLS = [("search_orders", 0.35), ("lookup_customer", 0.25), ("check_inventory", 0.4), ("create_ticket", 0.3)]
ANSWERS = [
    "Your order is on its way and should arrive in 2 days.",
    "I have cancelled the subscription effective today. Please let me know if anything else is needed.",
    '{"status": "refunded", "amount": 42.5}',
    "Done! A reset link was sent to your email.",
]


def iso(dt: datetime) -> str:
    return dt.isoformat()


def build_trace(rng: random.Random, started: datetime, version: str) -> tuple[dict, list[dict]]:
    tid = uuid.uuid4().hex
    model = {"v1": "gpt-4o", "v2": "gpt-4o-mini", "v3": "claude-sonnet-4"}[version]
    q = rng.choice(QUESTIONS).format(n=rng.randint(1000, 9999))
    messages = [
        {"role": "system", "content": f"You are a helpful support agent. Prompt {version}."},
        {"role": "user", "content": q},
    ]
    scenario = rng.choices(["ok", "loop", "tool_fail", "crash", "slow", "cycle"],
                           [72, 7 if version != "v3" else 2, 7, 4 if version == "v1" else 2, 5, 5])[0]
    t = started
    spans: list[dict] = []
    root = uuid.uuid4().hex[:16]

    def add(name, kind, dur, parent=root, **kw):
        nonlocal t
        sid = uuid.uuid4().hex[:16]
        s = {"trace_id": tid, "span_id": sid, "parent_span_id": parent, "name": name, "kind": kind,
             "start_time": iso(t), "end_time": iso(t + timedelta(seconds=dur))}
        s.update(kw)
        spans.append(s)
        t += timedelta(seconds=dur + 0.02)
        return s

    speed = {"v1": 1.0, "v2": 0.55, "v3": 0.8}[version]
    tin, tout = rng.randint(400, 1800), rng.randint(60, 400)

    def llm(note=""):
        add(f"{model.split('-')[0]}.chat", "llm", rng.uniform(0.6, 2.2) * speed * (4 if scenario == "slow" else 1),
            model=model, input={"messages": messages}, output=note or rng.choice(ANSWERS),
            input_tokens=tin + rng.randint(-100, 300), output_tokens=tout)

    llm("I'll look that up for you.")
    status, err, output = "ok", None, rng.choice(ANSWERS)
    if scenario == "loop":
        for _ in range(rng.randint(4, 7)):
            add("search_orders", "tool", 0.3 * speed, input={"query": q}, output={"results": []})
            llm("No results, trying again.")
        output = "I could not find your order."
    elif scenario == "cycle":
        for i in range(3):
            add("lookup_customer", "tool", 0.25, input={"step": i}, output={"id": 7})
            add("check_inventory", "tool", 0.3, input={"step": i}, output={"stock": 0})
        output = "Still checking..."
    elif scenario == "tool_fail":
        for i in range(rng.randint(2, 3)):
            add("create_ticket", "tool", 0.4, status="error", error="HTTPError 503: ticketing service unavailable",
                input={"attempt": i})
        llm()
    else:
        for name, dur in rng.sample(TOOLS, rng.randint(1, 3)):
            add(name, "tool", dur * speed * (6 if scenario == "slow" else 1), input={"q": q, "n": rng.random()},
                output={"ok": True})
        llm()
    if scenario == "crash":
        status, err, output = "error", "RuntimeError: context window exceeded", None

    root_span = {"trace_id": tid, "span_id": root, "parent_span_id": None, "name": "support-agent",
                 "kind": "agent", "status": status, "error": err, "start_time": iso(started),
                 "end_time": iso(t), "input": q, "output": output}
    meta = {"trace_id": tid, "prompt_version": version, "environment": "production",
            "tags": ["support", scenario] if scenario != "ok" else ["support"],
            "session_id": uuid.uuid4().hex[:8], "user_ref": f"user_{rng.randint(1, 60)}"}
    return meta, [root_span, *spans]


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default="http://localhost:8000")
    ap.add_argument("--traces", type=int, default=400)
    ap.add_argument("--days", type=int, default=7)
    a = ap.parse_args()
    rng = random.Random(42)
    c = httpx.Client(base_url=a.url, timeout=30)

    r = c.post("/v1/auth/register", json={"email": EMAIL, "password": PASSWORD, "name": "Demo User"})
    if r.status_code == 409:
        r = c.post("/v1/auth/login", json={"email": EMAIL, "password": PASSWORD})
    r.raise_for_status()
    auth = {"Authorization": f"Bearer {r.json()['access_token']}"}
    pid = c.post("/v1/projects", json={"name": "Support Agent"}, headers=auth).json()["id"]
    key = c.post(f"/v1/projects/{pid}/api-keys", json={"name": "seed", "scopes": ["ingest", "read"]},
                 headers=auth).json()["key"]
    for rule in (
        {"name": "Responds in under 6s", "kind": "max_latency_ms", "config": {"ms": 6000}},
        {"name": "No failing steps", "kind": "no_errors"},
        {"name": "Answer is not empty", "kind": "min_length", "config": {"chars": 10}},
        {"name": "Costs under 2 cents", "kind": "max_cost_usd", "config": {"usd": 0.02}},
    ):
        c.post(f"/v1/projects/{pid}/evals/rules", json=rule, headers=auth).raise_for_status()

    # AgentScope ships no price list: the demo project defines the prices of its three sample models.
    # These are illustrative numbers for the sample data only, not current provider prices.
    for model, i, o in (("gpt-4o", 2.5, 10.0), ("gpt-4o-mini", 0.15, 0.6), ("claude-sonnet-4", 3.0, 15.0)):
        c.put(f"/v1/projects/{pid}/prices", json={"model": model, "input_per_mtok": i, "output_per_mtok": o},
              headers=auth).raise_for_status()

    now = datetime.now(UTC)
    n = a.traces
    batch_t, batch_s = [], []
    for i in range(n):
        frac = i / n  # chronological: v1 -> v2 -> v3 rollout
        started = now - timedelta(days=a.days) * (1 - frac) - timedelta(minutes=rng.randint(0, 20))
        version = "v1" if frac < 0.45 else "v2" if frac < 0.75 else "v3"
        if rng.random() < 0.12:
            version = rng.choice(["v1", "v2", "v3"])
        meta, spans = build_trace(rng, started, version)
        batch_t.append(meta)
        batch_s.extend(spans)
        if len(batch_s) >= 200 or i == n - 1:
            c.post("/v1/ingest", json={"traces": batch_t, "spans": batch_s},
                   headers={"X-API-Key": key}).raise_for_status()
            batch_t, batch_s = [], []
    print(f"Seeded {n} traces into project {pid}.\nLogin: {EMAIL} / {PASSWORD}")


if __name__ == "__main__":
    main()
