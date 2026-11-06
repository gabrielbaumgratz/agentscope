import { Tracer, _store, type Span } from "./core.js";

type AnyFn = (...args: any[]) => any;

/**
 * Auto-instrument an OpenAI client (or any OpenAI-compatible client):
 *   const openai = wrapOpenAI(new OpenAI(), tracer)
 * Records model, messages, output / tool calls and token usage. Streaming is supported.
 */
export function wrapOpenAI<T extends { chat: { completions: { create: AnyFn } } }>(client: T, tracer: Tracer): T {
  const completions = client.chat.completions as { create: AnyFn & { __as?: boolean } };
  const original = completions.create;
  if (original.__as) return client;

  const wrapped: AnyFn & { __as?: boolean } = function (this: unknown, params: any, ...rest: any[]) {
    const span = tracer.startSpan(`openai.chat ${params?.model ?? ""}`.trim(), {
      kind: "llm",
      model: params?.model,
      input: { messages: params?.messages, temperature: params?.temperature, tools: params?.tools },
    });
    const finish = (resp: any) => {
      const msg = resp?.choices?.[0]?.message;
      span.setOutput(
        msg?.tool_calls?.length
          ? { content: msg.content, tool_calls: msg.tool_calls.map((c: any) => ({ name: c.function?.name, arguments: c.function?.arguments })) }
          : msg?.content,
      );
      if (resp?.usage) span.setUsage({ inputTokens: resp.usage.prompt_tokens, outputTokens: resp.usage.completion_tokens, model: resp.model });
    };
    return _store.run(span, async () => {
      try {
        const resp = await original.call(this, params, ...rest);
        if (params?.stream && resp && typeof resp[Symbol.asyncIterator] === "function") return wrapStream(resp, span);
        finish(resp);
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
  completions.create = wrapped;
  return client;
}

function wrapStream(stream: any, span: Span) {
  const parts: string[] = [];
  let usage: any;
  async function* gen() {
    try {
      for await (const chunk of stream) {
        for (const ch of chunk?.choices ?? []) if (ch?.delta?.content) parts.push(ch.delta.content);
        if (chunk?.usage) usage = chunk.usage;
        yield chunk;
      }
    } catch (e) {
      span.recordError(e);
      throw e;
    } finally {
      span.setOutput(parts.join(""));
      if (usage) span.setUsage({ inputTokens: usage.prompt_tokens, outputTokens: usage.completion_tokens });
      span.end();
    }
  }
  return gen();
}
