import { Tracer, _store } from "./core.js";

type AnyFn = (...args: any[]) => any;

/**
 * Auto-instrument an Anthropic client's `messages.create` (non-streaming).
 * The system prompt is stored as the first message so calls can be replayed.
 */
export function wrapAnthropic<T extends { messages: { create: AnyFn } }>(client: T, tracer: Tracer): T {
  const messages = client.messages as { create: AnyFn & { __as?: boolean } };
  const original = messages.create;
  if (original.__as) return client;

  const wrapped: AnyFn & { __as?: boolean } = function (this: unknown, params: any, ...rest: any[]) {
    if (params?.stream) return original.call(this, params, ...rest); // streaming: pass-through
    const system = Array.isArray(params?.system) ? params.system.map((b: any) => b.text ?? "").join(" ") : params?.system;
    const span = tracer.startSpan(`anthropic.messages ${params?.model ?? ""}`.trim(), {
      kind: "llm",
      model: params?.model,
      input: { messages: system ? [{ role: "system", content: system }, ...(params?.messages ?? [])] : params?.messages, max_tokens: params?.max_tokens },
    });
    return _store.run(span, async () => {
      try {
        const resp = await original.call(this, params, ...rest);
        const blocks: any[] = resp?.content ?? [];
        const text = blocks.filter((b) => b.type === "text").map((b) => b.text).join("");
        const tools = blocks.filter((b) => b.type === "tool_use").map((b) => ({ name: b.name, input: b.input }));
        span.setOutput(tools.length ? { content: text, tool_calls: tools } : text);
        if (resp?.usage) span.setUsage({ inputTokens: resp.usage.input_tokens, outputTokens: resp.usage.output_tokens, model: resp.model });
        span.end();
        return resp;
      } catch (e) {
        span.recordError(e);
        span.end();
        throw e;
      }
    });
  };
  wrapped.__as = true;
  messages.create = wrapped;
  return client;
}
