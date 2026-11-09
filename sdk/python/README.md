# agentscope-sdk (Python)

Trace your AI agents. Zero dependencies, Python 3.9+.

```bash
pip install ./sdk/python           # ainda não publicado no PyPI
```

```python
import agentscope

agentscope.init(api_key="asc_…", endpoint="http://localhost:8000",
                environment="production", prompt_version="v3")

@agentscope.tool()
def search_orders(query: str): ...

@agentscope.observe(name="support-agent")          # root span = one trace
def run(question: str):
    hits = search_orders(query=question)           # child span, kind="tool"
    with agentscope.span("chat", "llm", model="gpt-4o") as s:
        reply = call_model(question, hits)
        s.set_output(reply).set_usage(input_tokens=812, output_tokens=96)
    return reply
```

Cost is computed server-side from the model name, the token counts and the price you set for that model in the dashboard's Settings (nothing is built in), or you can pass `cost_usd` yourself.

## API

| Call | What it does |
| --- | --- |
| `init(api_key, endpoint, environment=, prompt_version=, flush_interval=2.0, max_batch=100, enabled=True, debug=False)` | Configure. Falls back to `AGENTSCOPE_API_KEY` / `AGENTSCOPE_ENDPOINT`. Without a key the SDK is a silent no-op. |
| `@observe(name=None, kind="agent", **trace_meta)` | Trace a sync or async function: args → input, return value → output, exceptions → error (re-raised). |
| `@tool()` / `@llm()` | `observe` with `kind="tool"` / `"llm"`. |
| `span(name, kind, input=, model=, tags=, session_id=, user_ref=, metadata=, prompt_version=)` | Context manager (`with` / `async with`). Trace-level kwargs apply when it is the root span. |
| `span.set_output(v)`, `.set_input(v)`, `.set_attribute(k, v)`, `.set_usage(input_tokens, output_tokens, model, cost_usd)` | Enrich a span. |
| `instrument_openai(client)` / `instrument_anthropic(client)` | Auto-trace `chat.completions.create` / `messages.create` (sync, async, OpenAI streaming). |
| `flush(timeout=10)` / `shutdown()` | Block until queued spans are sent. Called automatically at exit. |

Span kinds: `agent`, `llm`, `tool`, `retriever`, `chain`, `custom`.

## Guarantees

- **Never raises** into your code and **never blocks** it: spans go to a bounded queue (10 000) and are shipped by a background thread in batches.
- **Retries** 5xx / 429 / network errors with exponential backoff; drops 4xx (bad key) with a warning.
- **Bounded payloads**: values are made JSON-safe and truncated (8 000 chars per field by default).
- Context uses `contextvars`, so nesting works across `await` and `asyncio.gather`. Threads you start yourself do not inherit it: wrap with `contextvars.copy_context().run(...)`.

## Limits

Anthropic streaming is passed through untraced. Put token usage on **leaf LLM spans only**; the server sums every span that carries tokens.
