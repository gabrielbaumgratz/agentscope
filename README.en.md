# AgentScope

**English** · [Português](README.md)

Observability for AI agents. See every step, tool call, token and cent of each run, and catch loops, repeated failures and regressions as soon as a run finishes.

- **Traces and timeline**: a waterfall of every span, with inputs, outputs, errors, tokens and cost.
- **Detection**: tool loops, A→B→A→B call cycles, repeated failures, runaway step counts, latency/token/cost anomalies.
- **Dashboard**: success rate, p50/p95/p99 latency, cost by model, tool reliability, with period-over-period change.
- **Compare**: prompt versions or models side by side, with better/worse deltas.
- **Evals**: rules (contains, regex, JSON, latency, cost, no errors, LLM judge) run on every finished run, plus human ratings.
- **Replay**: re-run a recorded LLM call with another model or system prompt. Tool calls are never re-executed.
- **Ingest**: Python SDK, TypeScript SDK, or any OpenTelemetry exporter (OTLP/HTTP).
- **Auth**: users with roles (viewer / editor / owner) and per-project API keys with scopes.

Stack: FastAPI · SQLAlchemy · PostgreSQL · Redis · OpenTelemetry · Next.js · TypeScript · Docker.

## Run it

### Docker (Postgres + Redis + worker + web)

```bash
cp .env.example .env     # set AGENTSCOPE_SECRET_KEY and POSTGRES_PASSWORD
docker compose up --build
```

Dashboard on http://localhost:3000, API docs on http://localhost:8000/docs.

### Local, no Docker (SQLite, jobs run inline)

```bash
cd backend
python -m venv .venv && .venv/Scripts/activate      # source .venv/bin/activate on macOS/Linux
pip install -e ".[dev]"
uvicorn app.main:app --reload                        # http://localhost:8000
python scripts/seed_demo.py                          # 400 realistic traces; demo@agentscope.dev / demo-password

cd ../web && npm install && npm run dev              # http://localhost:3000
```

## Send your first trace

1. Sign in, open **Settings**, create an API key with the `ingest` scope.
2. Instrument your agent:

```python
import agentscope
agentscope.init(api_key="asc_…", endpoint="http://localhost:8000", prompt_version="v1")

@agentscope.observe()
def my_agent(question): ...
```

Runnable examples live in [`examples/`](examples): a stuck agent that triggers loop detection, an OpenTelemetry exporter, and a TypeScript agent. SDK docs: [Python](sdk/python/README.md) · [TypeScript](sdk/typescript/README.md).

## REST API

Interactive docs at `/docs`. Auth: `Authorization: Bearer <jwt-or-api-key>` (or `X-API-Key`).

| Method and path | Auth | Purpose |
| --- | --- | --- |
| `POST /v1/ingest` | key `ingest` | Batch of spans + trace metadata (idempotent) |
| `POST /v1/otlp/traces` | key `ingest` | OTLP/HTTP export, protobuf or JSON |
| `POST /v1/auth/register` · `/login` · `GET /v1/me` | none / JWT | Accounts |
| `/v1/projects`, `/{id}/members`, `/{id}/api-keys`, `/{id}/prices` | JWT (owner for keys/members) | Projects |
| `GET /v1/projects/{id}/traces` · `/traces/{trace_id}` | viewer / key `read` | List (filters, sort, paging) and detail |
| `POST …/traces/{trace_id}/replay` · `/feedback` | editor / key `admin` | Replay a call, rate a run |
| `GET /v1/projects/{id}/metrics` · `/compare` | viewer | Dashboard and version comparison |
| `GET/PATCH /v1/projects/{id}/issues` | viewer / editor | Detected problems |
| `/v1/projects/{id}/evals/rules`, `/evals/run`, `/evals/summary` | viewer / editor | Evaluation rules and results |

## Development

```bash
cd backend && pytest && ruff check app tests          # 30 tests
cd sdk/python && PYTHONPATH=. pytest                   # 13 tests
cd sdk/typescript && npm test                          # 9 tests
PYTHONPATH="backend;sdk/python" pytest tests/e2e       # SDK → real server → API (use ':' on macOS/Linux)
cd web && npm run lint && npm run build
```

CI (`.github/workflows/ci.yml`) runs all of it, the backend suite against SQLite **and** PostgreSQL, Alembic migration checks, and a Docker Compose smoke test.

## Docs

- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- Configuration: every setting is an `AGENTSCOPE_*` environment variable, see [`backend/app/config.py`](backend/app/config.py).

## Project layout

```
backend/      FastAPI app, Alembic migrations, tests, demo seeder
sdk/python/   agentscope-sdk
sdk/typescript/ @agentscope/sdk
web/          Next.js dashboard
examples/     Runnable instrumentation examples
tests/e2e/    SDK → server end-to-end test
docs/         Architecture
```
