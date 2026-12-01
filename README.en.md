<div align="center">

<img src="docs/logo.svg" alt="AgentScope logo" width="84" height="84">

# AgentScope

**See what your AI agents actually did.**<br>
Every step, tool call, token and cent of each run. Loops and failures flagged the moment they finish.

[Português](README.md) · [English](README.en.md)

![Python](https://img.shields.io/badge/Python-3.11+-183020?style=flat-square&logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-API-183020?style=flat-square&logo=fastapi&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-dashboard-183020?style=flat-square&logo=nextdotjs&logoColor=white)
![OpenTelemetry](https://img.shields.io/badge/OpenTelemetry-OTLP-183020?style=flat-square&logo=opentelemetry&logoColor=white)
![Languages](https://img.shields.io/badge/languages-PT%20·%20EN%20·%20ES-183020?style=flat-square)

<br>

<a href="docs/video/motion.mp4"><img src="docs/video/motion.gif" alt="AgentScope intro animation: from the prompt to the detected loop, with animated type and product screens" width="920"></a>

**✦ AgentScope in 47 seconds** (in Portuguese) · [open the animation as MP4](docs/video/motion.mp4)

<sub>Animation made with Remotion (<code>video/</code> folder); numbers on the animated panels are illustrative.</sub>

<br><br>

<a href="docs/video/demo.mp4"><img src="docs/video/demo.gif" alt="Demo video: landing screen, sign-up, guided tour, first run arriving, loop detected on the timeline, dashboard, comparison and settings" width="920"></a>

**▶ See it working** (1 min 40 s, captions in Portuguese) · [open the MP4](docs/video/demo.mp4)

<sub>Recorded on the running app. The first run is really sent during the recording; the dashboard with history and the screenshots use sample data from the optional <code>backend/scripts/seed_demo.py</code>. AgentScope itself never creates fake data: a new account starts empty.</sub>

</div>

<br>

> **In 30 seconds.** Add two lines of code to your AI agent. Every run becomes a timeline of all its steps: what went in and out of each one, how long it took and what it cost. AgentScope detects on its own when the agent loops, fails or gets more expensive than usual. It runs on your machine and it is open source.

---

## What it is

An AI agent is a program that decides what to do on its own: it calls a model (GPT, Claude, Gemini), uses tools (look up an order, query a database, open a ticket), reads the result and picks the next step. One run becomes a chain of dozens of steps.

When something goes wrong, plain logs don't help: you see the start and the end, not **where** the agent got lost.

AgentScope is a **security camera for that chain**. Each run becomes a *trace*, a timeline of every step. On top of it, rules catch the known problems, and you compare prompt versions with numbers instead of gut feeling. Same idea as LangSmith, Langfuse or Helicone, but self-contained and running on your machine.

| Without AgentScope | With AgentScope |
| --- | --- |
| You read scattered logs trying to rebuild what happened | A timeline with every step, input and output |
| You find the loop when the bill arrives | The loop is flagged as soon as the run ends |
| "I think the new prompt is better" | Success, latency and cost of both versions side by side |
| You don't know which tool fails most | Failure rate and timing per tool |
| Your data ends up in another company's service | Everything stays in your database |

## What it does

- **Timeline of every run**, with inputs, outputs, tokens, cost and errors per step.
- **Automatic detection**: tool loops, A→B→A→B cycles, repeated failures, runaway step counts, latency/token/cost anomalies.
- **Dashboard**: success rate, p50/p95/p99 latency, cost by model, tool reliability, with period-over-period change.
- **Compare** prompt versions or models side by side, with better/worse deltas.
- **Evals**: rules (contains, regex, JSON, latency, cost, no errors, LLM judge) run on every finished run, plus human ratings.
- **Replay**: re-run a recorded LLM call with another model or system prompt. Tool calls are never re-executed.
- **First run, guided**: a 14-step tour on first visit and a real getting-started flow (creates your key, shows the code, detects your first run). No sample data is ever inserted.
- **Three languages**: the dashboard speaks English, Portuguese and Spanish, in light and dark themes (both set in Settings).
- **Your prices, not ours**: no price list is built in. You add the models you use; models seen without a price are listed for you to fill in.
- **Privacy**: no cookies, no analytics, no third-party requests. The browser stores only sign-in, theme, language, time range, last project and a tour flag, so there is no cookie banner. `npm run ux` checks it.
- **Ingest** with the Python SDK, the TypeScript SDK, or any OpenTelemetry exporter (OTLP/HTTP).
- **Auth**: users with roles (viewer / editor / owner) and per-project API keys with scopes.

<img src="docs/screenshots/overview-dark.png" alt="AgentScope overview: metrics, runs chart and detected issues" width="900">

<img src="docs/screenshots/trace-dark.png" alt="Trace timeline with a detected loop" width="900">

<img src="docs/screenshots/compare-dark.png" alt="Prompt version comparison" width="900">

<img src="docs/screenshots/settings-dark.png" alt="Settings: theme, language, API keys, members and model prices" width="900">

---

## Install in 1 minute

### Install with AI: the easy way

Open your coding agent in an empty folder and paste the prompt below. It clones, installs, starts and verifies everything.

```text
Clone https://github.com/gabrielbaumgratz/agentscope.git, read README.en.md and AGENTS.md
and install the project without Docker, using SQLite: create the backend virtualenv (Python 3.11+),
install the backend and dashboard dependencies (Node 20+), start the API on port 8000 and the
dashboard on port 3000. Run the backend tests to confirm everything is fine and tell me which
address to open. Do not create fake data; only run the demo seed if I ask.
```

| Claude Code | Codex | Antigravity |
| --- | --- | --- |
| Run `claude` in the empty folder, paste the prompt, approve the permissions. | Run `codex` in the empty folder and paste the prompt. | Open the empty folder in Antigravity and paste the prompt in the agent panel. |

> **Private repository?** The agent needs GitHub access (`gh auth login` or an SSH key) until the repository is public.

### Docker (PostgreSQL + Redis + worker + dashboard)

```bash
git clone https://github.com/gabrielbaumgratz/agentscope.git
cd agentscope
cp .env.example .env     # set AGENTSCOPE_SECRET_KEY and POSTGRES_PASSWORD
docker compose up --build
```

Dashboard on http://localhost:3000, API docs on http://localhost:8000/docs.

### Manual, no Docker (SQLite, jobs run inline)

Requires Python 3.11+ and Node 20+.

```bash
cd backend
python -m venv .venv && .venv/Scripts/activate      # macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
uvicorn app.main:app --reload                        # http://localhost:8000

cd ../web && npm install && npm run dev              # http://localhost:3000
```

Open http://localhost:3000, create an account and follow the tour. Want a full dashboard to look at? `python backend/scripts/seed_demo.py` creates 400 sample runs (`demo@agentscope.dev` / `demo-password`).

## Send your first trace

1. Sign in. On a new project the Overview creates an API key for you and shows the code to paste. Or use **Settings** and create a key with the `ingest` scope.
2. Instrument your agent:

```python
import agentscope
agentscope.init(api_key="asc_…", endpoint="http://localhost:8000", prompt_version="v1")

@agentscope.observe()
def my_agent(question): ...
```

Runnable examples live in [`examples/`](examples): a stuck agent that triggers loop detection, an OpenTelemetry exporter, and a TypeScript agent. SDK docs: [Python](sdk/python/README.md) · [TypeScript](sdk/typescript/README.md). The SDKs are not on PyPI/npm yet: install them from the folders (`pip install ./sdk/python`).

## Using it with Claude Code

- **The agents and scripts you build.** Anything of yours that calls the Anthropic API (or another model) goes into AgentScope with the SDK. `agentscope.instrument_anthropic(client)` records model, input, output, tokens and cost.
- **Your own Claude Code sessions (beta).** Claude Code exports OpenTelemetry traces and AgentScope receives OTLP. In `~/.claude/settings.json` (Claude Code ignores these variables in repository settings):

```json
{
  "env": {
    "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
    "CLAUDE_CODE_ENHANCED_TELEMETRY_BETA": "1",
    "OTEL_TRACES_EXPORTER": "otlp",
    "OTEL_EXPORTER_OTLP_TRACES_PROTOCOL": "http/protobuf",
    "OTEL_EXPORTER_OTLP_TRACES_ENDPOINT": "http://localhost:8000/v1/otlp/traces",
    "OTEL_EXPORTER_OTLP_TRACES_HEADERS": "Authorization=Bearer asc_..."
  }
}
```

Restart Claude Code. Each prompt becomes a `claude_code.interaction` trace with the spans of each model call. **Privacy:** spans carry session metadata such as the account email and may carry prompt snippets. Use it only against an AgentScope you own, local or private. This is beta on both sides: the spans arrive and model calls are recognised, while Claude Code tool and token details may still show up only as span attributes.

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
cd backend && pytest && ruff check app tests          # 76 tests, 42 of them security (incl. sharing a project with partners)
cd sdk/python && PYTHONPATH=. pytest                   # 13 tests
cd sdk/typescript && npm test                          # 9 tests
PYTHONPATH="backend;sdk/python" pytest tests/e2e       # SDK → real server → API (use ':' on macOS/Linux)
cd web && npm run lint && npm run build
cd web && npm run a11y                                 # accessibility (axe, WCAG 2.2 AA); API and dashboard must be running
```

CI (`.github/workflows/ci.yml`) runs all of it, the backend suite against SQLite **and** PostgreSQL, Alembic migration checks, and a Docker Compose smoke test. Coding agents: see [AGENTS.md](AGENTS.md).

## Docs

- [Architecture and technical decisions](docs/ARCHITECTURE.md)
- Configuration: every setting is an `AGENTSCOPE_*` environment variable, see [`backend/app/config.py`](backend/app/config.py).

## Project layout

```
backend/          FastAPI app, Alembic migrations, tests, demo seeder
sdk/python/       agentscope-sdk
sdk/typescript/   @agentscope/sdk
web/              Next.js dashboard
examples/         Runnable instrumentation examples
tests/e2e/        SDK → server end-to-end test
video/            Intro animation (Remotion)
docs/             Architecture, logo, screenshots and videos
AGENTS.md         Guide for coding agents (Claude Code, Codex, Antigravity)
```

## Known limits

- The SDKs are not published on PyPI/npm yet.
- Replay re-runs LLM calls only, never tools (side effects).
- Metrics are computed over a window of up to 50,000 runs; hourly rollups are the next step for larger volumes.
- The dashboard session lives in `localStorage`; an `httpOnly` cookie is the production-grade choice.
- Anthropic streaming is not traced by the SDK; OpenAI streaming is.
- Models without a price show cost $0 until you add one (the dashboard tells you).

## License

[MIT](LICENSE): use, modify and distribute it, keeping the copyright notice.

---

<div align="center">

Made by [Gabriel Baumgratz](https://gabrielbaumgratz.com.br), free for everyone.

</div>
