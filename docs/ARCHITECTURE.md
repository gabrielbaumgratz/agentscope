# AgentScope architecture

## Overview

```
 Python SDK ─┐                                   ┌─ analyze_trace job ──► Issue rows, EvalResult rows
 TS SDK ─────┼─► POST /v1/ingest ─┐              │   (cost already set at ingest)
 OTel apps ──┘   POST /v1/otlp/traces            │
                                  ▼              │
                         FastAPI (routers → services → SQLAlchemy 2)
                                  │ commit ──► JobQueue ── Redis list ──► worker (python -m app.worker)
                                  ▼                      └─ or inline when Redis is not configured
                         PostgreSQL (SQLite for dev/tests)
                                  ▲
 Next.js dashboard ── JWT ────────┘   (read API: traces, metrics, issues, compare, evals, replay)
```

| Layer | Path | Responsibility |
| --- | --- | --- |
| HTTP | `backend/app/routers/` | Validation, auth dependencies, response shaping. No business logic. |
| Services | `backend/app/services/` | `ingest` (upsert + aggregates), `detection` (pure rules), `evals`, `metrics`, `pricing`, `replay` (provider abstraction), `otlp` (mapping), `analysis` (the background job). |
| Auth | `backend/app/deps.py`, `security.py` | Two principals: users (JWT, role via `Membership`) and API keys (one project, scopes). |
| Jobs | `backend/app/queue.py` | `@job` registry; `InlineQueue` or `RedisQueue`. |
| Schema | `backend/app/models.py`, `alembic/` | One migration per change; CI checks migrations match the models. |
| SDKs | `sdk/python`, `sdk/typescript` | Zero-dependency tracers. |
| UI | `web/` | Next.js App Router, client-rendered screens over the REST API. |

## Data model

`User ─< Membership >─ Project ─< ApiKey`, `Project ─< Trace ─< Span`, `Trace ─< Issue`, `Trace ─< EvalResult >─ EvalRule`, `Project ─< ModelPrice`.

- A **trace** is one run of an agent; a **span** is a step (`agent | llm | tool | retriever | chain | custom`). Spans form a tree via `parent_span_id`.
- Trace aggregates (tokens, cost, counts, duration, status) are **denormalised onto `traces`** and recomputed from the spans on every ingest. List and dashboard queries therefore never join `spans`.
- `(project_id, trace_id)` and `(trace_pk, span_id)` are unique: ids come from the client, so tenants never collide and re-sending is an upsert.

## Request lifecycle: ingest

1. API key resolves to a project (`sha256(key)` lookup; scope `ingest` required).
2. Payload validated (Pydantic) and bounded: ≤ 500 spans per batch, ≤ 10 MB body, every JSON field clipped to 20 000 chars.
3. Traces and spans are upserted. A late `running` event never regresses a finished span, so SDKs may send start and end events in any order.
4. Cost = `tokens × price`, from the project's overrides or the built-in table, unless the client supplied `cost_usd`.
5. Aggregates are recomputed; the transaction commits.
6. For every trace that is no longer running, `analyze_trace` is enqueued. The job runs detection and evaluations; it is idempotent and preserves human decisions (a resolved issue stays resolved on re-analysis).

## Detection

Deterministic rules in `services/detection.py`, tuned through `AGENTSCOPE_*` settings:

| Type | Fires when |
| --- | --- |
| `tool_loop` | same tool and identical arguments (hash) ≥ 3 times |
| `tool_cycle` | a block of 2–4 tool names repeats ≥ 3 times in a row (A,B,A,B,A,B) |
| `repeated_failure` / `tool_error` | the same step fails ≥ 2 times / once |
| `agent_failure` | the root span ended in error |
| `excessive_steps` | more than 25 LLM calls in a run |
| `empty_output` | succeeded with no output |
| `latency_anomaly`, `token_anomaly`, `cost_anomaly` | z-score ≥ 3 against the last 200 finished runs of the same agent (fallback: whole project), needs ≥ 20 samples |

## Security model

- **Passwords**: scrypt (stdlib, per-user salt). Login is rate limited (in-process; 10/min per IP+email) and does constant-time-ish verification for unknown users.
- **Sessions**: HS256 JWT, 12 h. The production config refuses to boot with the default secret.
- **API keys**: 256-bit random, stored as SHA-256, shown once, revocable, bound to one project, scopes `ingest | read | admin`. A key cannot manage keys or members; a JWT cannot ingest.
- **Authorization**: roles `viewer < editor < owner`. Viewers read; editors manage issues, evals, prices and replay; owners manage keys, members and the project. Non-members get `404`, not `403`, so project ids do not leak.
- **Tenancy**: every query is scoped by `project_id` taken from the authenticated principal or a path param that has been authorised.
- **Input**: schema validation, size limits, no raw SQL, no secrets in logs. Errors never leak stack traces (`500` returns a request id; details stay in logs).

## Technical decisions

| Decision | Why | Trade-off |
| --- | --- | --- |
| **Dual-mode DB** (SQLite dev/tests, PostgreSQL prod) with portable `JSON` columns | Fast local loop with zero setup; same code in prod; CI runs the suite on both | No Postgres-only features (JSONB indexes, partitioning) until needed |
| **Aggregates in Python over a bounded window** (≤ 50 000 traces) | Percentiles are identical on both databases; simple | Not for millions of rows per window. Next step: hourly rollup table or TimescaleDB |
| **Denormalised trace totals** | O(1) list/filters/sorts | Must recompute on every ingest (cheap: one trace's spans) |
| **Redis list as the queue, inline fallback** | One dependency that is also useful later for rate limits and caching; zero-config single-node mode | At-most-once delivery on worker crash. Move to a streams consumer group when jobs become critical |
| **Sync SQLAlchemy in a threadpool** | Simple, debuggable, fast enough; endpoints are DB-bound | Async would help only at very high connection counts |
| **Replay re-runs LLM spans only** | Tool calls have side effects; re-running them silently would be dangerous | Not a full deterministic agent replay. Replays are saved as new traces tagged `replay` so they can be compared |
| **OTLP in addition to the SDKs** | Any OpenTelemetry-instrumented app works with no SDK; GenAI semantic conventions map to llm/tool spans | OTLP/HTTP only (protobuf and JSON), no gRPC |
| **JWT in `localStorage` for the dashboard** | Simple static client; no server-side session store | XSS-exposed. Production hardening: httpOnly cookie via a same-site proxy, plus a strict CSP |
| **Client-rendered UI** | Auth token lives in the browser; every screen is a live query | No SSR data; first paint is a skeleton |
| **Prices as data, not code** | Providers change prices; per-project override table | Defaults are approximate and must be reviewed |

## Observability of the platform itself

Every request is logged with a request id (`X-Request-ID`) and latency. Setting `AGENTSCOPE_OTEL_ENABLED=true` plus the standard `OTEL_EXPORTER_OTLP_ENDPOINT` instruments the API with OpenTelemetry. Pointed at `/v1/otlp/traces` of another AgentScope instance, it traces itself.

## Known limits and next steps

- Rate limiting for ingest (per key) and a Redis-backed login limiter for multi-replica deployments.
- Hourly rollups for large projects; retention policy and partitioned `spans`.
- Streaming spans for Anthropic in the SDKs; `llm_judge` batching and cost caps.
- Pagination cursors instead of offsets on very large trace lists.
