import { Tracer, Span, currentSpan, safe, type InitOptions, type SpanOptions, type SpanKind } from "./core.js";
import { wrapOpenAI } from "./openai.js";
import { wrapAnthropic } from "./anthropic.js";

export { Tracer, Span, currentSpan, safe, wrapOpenAI, wrapAnthropic };
export type { InitOptions, SpanOptions, SpanKind };
export type { TraceMeta } from "./core.js";

let tracer: Tracer = new Tracer({ enabled: false });

/** Configure the SDK. Falls back to AGENTSCOPE_API_KEY / AGENTSCOPE_ENDPOINT env vars. */
export function init(opts: InitOptions = {}): Tracer {
  tracer = new Tracer({
    ...opts,
    apiKey: opts.apiKey ?? process.env.AGENTSCOPE_API_KEY,
    endpoint: opts.endpoint ?? process.env.AGENTSCOPE_ENDPOINT,
    environment: opts.environment ?? process.env.AGENTSCOPE_ENVIRONMENT,
    promptVersion: opts.promptVersion ?? process.env.AGENTSCOPE_PROMPT_VERSION,
  });
  return tracer;
}

export const getTracer = () => tracer;

/** Run `fn` inside a span. Nested calls become child spans. Errors are recorded and re-thrown. */
export function span<T>(name: string, opts: SpanOptions, fn: (s: Span) => Promise<T> | T): Promise<T>;
export function span<T>(name: string, fn: (s: Span) => Promise<T> | T): Promise<T>;
export function span<T>(name: string, a: SpanOptions | ((s: Span) => Promise<T> | T), b?: (s: Span) => Promise<T> | T) {
  return typeof a === "function" ? tracer.span(name, {}, a) : tracer.span(name, a, b!);
}

/** Wrap a function so every call is traced (args as input, return value as output). */
export function observe<A extends unknown[], R>(
  fn: (...args: A) => R | Promise<R>,
  opts: SpanOptions & { name?: string } = {},
): (...args: A) => Promise<R> {
  const { name = fn.name || "anonymous", kind = "agent", ...rest } = opts;
  return (...args: A) =>
    tracer.span(name, { kind, input: args.length === 1 ? args[0] : args, ...rest }, async (s) => {
      const out = await fn(...args);
      s.setOutput(out);
      return out;
    });
}

/** Shorthand for `observe(fn, { kind: "tool" })`. */
export const tool = <A extends unknown[], R>(fn: (...args: A) => R | Promise<R>, name?: string) =>
  observe(fn, { kind: "tool", name });

export const flush = () => tracer.flush();
export const shutdown = () => tracer.shutdown();
