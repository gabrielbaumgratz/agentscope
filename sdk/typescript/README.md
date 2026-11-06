# @agentscope/sdk (TypeScript)

Trace your AI agents from Node 18+. Zero runtime dependencies.

```bash
# ainda não publicado no npm: build local e instale da pasta
cd sdk/typescript && npm install && npm run build
npm install ./sdk/typescript   # no seu projeto
```

```ts
import * as agentscope from "@agentscope/sdk";
import OpenAI from "openai";

const tracer = agentscope.init({
  apiKey: process.env.AGENTSCOPE_API_KEY, endpoint: "http://localhost:8000",
  environment: "production", promptVersion: "v3",
});
const openai = agentscope.wrapOpenAI(new OpenAI(), tracer);   // every call becomes an llm span

const searchOrders = agentscope.tool(async (query: string) => [/* … */], "search_orders");

export const supportAgent = agentscope.observe(async (question: string) => {
  const hits = await searchOrders(question);                  // child span, kind "tool"
  const r = await openai.chat.completions.create({ model: "gpt-4o", messages: [{ role: "user", content: question }] });
  return r.choices[0].message.content;
}, { name: "support-agent" });

await supportAgent("Where is my order?");
await agentscope.flush();                                     // call before a serverless handler returns
```

## API

- `init(opts)` → `Tracer`. Options: `apiKey`, `endpoint`, `environment`, `promptVersion`, `flushIntervalMs`, `maxBatch`, `maxRetries`, `enabled`, `fetch`. Env fallbacks: `AGENTSCOPE_API_KEY`, `AGENTSCOPE_ENDPOINT`.
- `observe(fn, { name, kind, tags, sessionId, userRef, metadata })` and `tool(fn, name)`: wrap a function.
- `span(name, opts?, fn)`: run `fn` inside a span; `fn` receives the `Span` (`setOutput`, `setInput`, `setAttribute`, `setUsage`).
- `wrapOpenAI(client, tracer)` (plain + streaming) and `wrapAnthropic(client, tracer)` (non-streaming).
- `flush()` / `shutdown()`.

Context flows through `AsyncLocalStorage`: nesting works across `await` and `Promise.all`. Errors are recorded and re-thrown; the SDK itself never throws. Failed sends are retried with backoff (5xx / 429 / network) or dropped (4xx).
