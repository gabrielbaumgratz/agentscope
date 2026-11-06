/**
 * AgentScope TypeScript SDK core.
 *
 * - Zero runtime dependencies (uses global fetch + node:async_hooks).
 * - Never throws into user code and never blocks it: spans are batched and flushed in the
 *   background with retry + exponential backoff.
 * - Context propagates through async/await via AsyncLocalStorage.
 */
import { AsyncLocalStorage } from "node:async_hooks";
import { randomBytes } from "node:crypto";

export type SpanKind = "agent" | "llm" | "tool" | "retriever" | "chain" | "custom";

export interface InitOptions {
  apiKey?: string;
  endpoint?: string;
  environment?: string;
  promptVersion?: string;
  flushIntervalMs?: number;
  maxBatch?: number;
  maxQueue?: number;
  maxFieldChars?: number;
  maxRetries?: number;
  timeoutMs?: number;
  enabled?: boolean;
  fetch?: typeof fetch;
}

export interface TraceMeta {
  promptVersion?: string;
  environment?: string;
  tags?: string[];
  sessionId?: string;
  userRef?: string;
  metadata?: Record<string, unknown>;
}

export interface SpanOptions extends TraceMeta {
  kind?: SpanKind;
  input?: unknown;
  model?: string;
}

const newId = () => randomBytes(8).toString("hex");

export function safe(value: unknown, limit = 8000, depth = 0): unknown {
  if (value === null || value === undefined) return value ?? null;
  const t = typeof value;
  if (t === "boolean" || t === "number") return Number.isFinite(value as number) || t === "boolean" ? value : String(value);
  if (t === "string") {
    const s = value as string;
    return s.length <= limit ? s : s.slice(0, limit) + "…";
  }
  if (t === "bigint") return String(value);
  if (t === "function" || t === "symbol") return `<${t}>`;
  if (depth > 6) return "<max depth>";
  if (value instanceof Error) return { name: value.name, message: value.message };
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.slice(0, 200).map((v) => safe(v, limit, depth + 1));
  if (value instanceof Map) return safe(Object.fromEntries(value), limit, depth + 1);
  if (value instanceof Set) return safe([...value], limit, depth + 1);
  if (typeof (value as { toJSON?: unknown }).toJSON === "function") {
    try {
      return safe((value as { toJSON(): unknown }).toJSON(), limit, depth + 1);
    } catch {
      /* fall through */
    }
  }
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as object).slice(0, 200)) out[k] = safe(v, limit, depth + 1);
  return out;
}

const store = new AsyncLocalStorage<Span>();

export class Span {
  readonly traceId: string;
  readonly spanId = newId();
  readonly startTime = new Date().toISOString();
  endTime?: string;
  input?: unknown;
  output?: unknown;
  model?: string;
  error?: string;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
  attributes: Record<string, unknown> = {};
  private ended = false;

  constructor(
    private readonly tracer: Tracer,
    readonly name: string,
    readonly kind: SpanKind,
    readonly parent: Span | undefined,
    readonly traceMeta: TraceMeta = {},
    opts: { input?: unknown; model?: string } = {},
  ) {
    this.traceId = parent?.traceId ?? newId() + newId();
    this.input = opts.input;
    this.model = opts.model;
  }

  setInput(v: unknown) { this.input = v; return this; }
  setOutput(v: unknown) { this.output = v; return this; }
  setAttribute(k: string, v: unknown) { this.attributes[k] = v; return this; }
  setUsage(u: { inputTokens?: number; outputTokens?: number; model?: string; costUsd?: number }) {
    if (u.inputTokens !== undefined) this.inputTokens = u.inputTokens;
    if (u.outputTokens !== undefined) this.outputTokens = u.outputTokens;
    if (u.model) this.model = u.model;
    if (u.costUsd !== undefined) this.costUsd = u.costUsd;
    return this;
  }
  recordError(e: unknown) {
    this.error = e instanceof Error ? `${e.name}: ${e.message}` : String(e);
    return this;
  }
  end() {
    if (this.ended) return;
    this.ended = true;
    this.endTime = new Date().toISOString();
    try {
      this.tracer._emit(this);
    } catch {
      /* instrumentation must never throw */
    }
  }
}

class NoopSpan extends Span {
  constructor(tracer: Tracer, name: string) { super(tracer, name, "custom", undefined); }
  override end() {}
}

type Item = { type: "span" | "trace"; payload: Record<string, unknown> };

export class Tracer {
  readonly enabled: boolean;
  dropped = 0;
  sent = 0;
  private readonly url: string;
  private queue: Item[] = [];
  private timer?: ReturnType<typeof setTimeout>;
  private inflight = new Set<Promise<void>>();
  private readonly o: Required<Omit<InitOptions, "apiKey" | "endpoint" | "environment" | "promptVersion" | "fetch">>;
  private readonly fetchFn: typeof fetch;

  constructor(private readonly opts: InitOptions = {}) {
    this.enabled = (opts.enabled ?? true) && !!opts.apiKey;
    this.url = (opts.endpoint ?? "http://localhost:8000").replace(/\/$/, "") + "/v1/ingest";
    this.o = {
      flushIntervalMs: opts.flushIntervalMs ?? 2000,
      maxBatch: opts.maxBatch ?? 100,
      maxQueue: opts.maxQueue ?? 10_000,
      maxFieldChars: opts.maxFieldChars ?? 8000,
      maxRetries: opts.maxRetries ?? 3,
      timeoutMs: opts.timeoutMs ?? 10_000,
      enabled: this.enabled,
    };
    this.fetchFn = opts.fetch ?? globalThis.fetch;
  }

  startSpan(name: string, o: SpanOptions = {}): Span {
    if (!this.enabled) return new NoopSpan(this, name);
    const parent = store.getStore();
    const { kind = "custom", input, model, ...meta } = o;
    return new Span(this, name, kind, parent instanceof NoopSpan ? undefined : parent, meta, { input, model });
  }

  /** Run `fn` inside a span; the span becomes the parent of anything started within. */
  async span<T>(name: string, o: SpanOptions, fn: (s: Span) => Promise<T> | T): Promise<T> {
    const s = this.startSpan(name, o);
    return store.run(s, async () => {
      try {
        return await fn(s);
      } catch (e) {
        s.recordError(e);
        throw e;
      } finally {
        s.end();
      }
    });
  }

  _emit(s: Span) {
    const lim = this.o.maxFieldChars;
    const payload: Record<string, unknown> = {
      trace_id: s.traceId,
      span_id: s.spanId,
      parent_span_id: s.parent?.spanId ?? null,
      name: s.name,
      kind: s.kind,
      status: s.error ? "error" : "ok",
      start_time: s.startTime,
      end_time: s.endTime,
      attributes: safe(s.attributes, lim),
    };
    if (s.model) payload.model = s.model;
    if (s.error) payload.error = s.error;
    if (s.inputTokens !== undefined) payload.input_tokens = s.inputTokens;
    if (s.outputTokens !== undefined) payload.output_tokens = s.outputTokens;
    if (s.costUsd !== undefined) payload.cost_usd = s.costUsd;
    if (s.kind === "tool") payload.tool_name = s.name;
    if (s.input !== undefined) payload.input = safe(s.input, lim);
    if (s.output !== undefined) payload.output = safe(s.output, lim);
    this.push({ type: "span", payload });

    if (!s.parent) {
      const m = s.traceMeta;
      const meta: Record<string, unknown> = {
        trace_id: s.traceId,
        environment: m.environment ?? this.opts.environment,
        prompt_version: m.promptVersion ?? this.opts.promptVersion,
        tags: m.tags,
        session_id: m.sessionId,
        user_ref: m.userRef,
        metadata: m.metadata,
        input: s.input !== undefined ? safe(s.input, lim) : undefined,
        output: s.output !== undefined ? safe(s.output, lim) : undefined,
      };
      for (const k of Object.keys(meta)) if (meta[k] === undefined) delete meta[k];
      this.push({ type: "trace", payload: meta });
    }
  }

  private push(item: Item) {
    if (this.queue.length >= this.o.maxQueue) { this.dropped++; return; }
    this.queue.push(item);
    if (this.queue.length >= this.o.maxBatch) void this.kick();
    else if (!this.timer) {
      this.timer = setTimeout(() => void this.kick(), this.o.flushIntervalMs);
      this.timer.unref?.();
    }
  }

  private kick(): Promise<void> {
    if (this.timer) { clearTimeout(this.timer); this.timer = undefined; }
    const p = (async () => {
      while (this.queue.length) await this.send(this.queue.splice(0, this.o.maxBatch));
    })().finally(() => this.inflight.delete(p));
    this.inflight.add(p);
    return p;
  }

  private async send(items: Item[]) {
    const body = JSON.stringify({
      spans: items.filter((i) => i.type === "span").map((i) => i.payload),
      traces: items.filter((i) => i.type === "trace").map((i) => i.payload),
    });
    let delay = 500;
    for (let attempt = 0; attempt <= this.o.maxRetries; attempt++) {
      try {
        const ctl = new AbortController();
        const to = setTimeout(() => ctl.abort(), this.o.timeoutMs);
        const res = await this.fetchFn(this.url, {
          method: "POST",
          body,
          signal: ctl.signal,
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${this.opts.apiKey}`,
            "User-Agent": "agentscope-js/0.1",
          },
        }).finally(() => clearTimeout(to));
        if (res.ok) { this.sent += items.length; return; }
        if (res.status < 500 && res.status !== 429) { this.dropped += items.length; return; }
      } catch {
        /* network error: retry */
      }
      if (attempt < this.o.maxRetries) { await new Promise((r) => setTimeout(r, delay)); delay *= 2; }
    }
    this.dropped += items.length;
  }

  /** Resolve once everything queued so far has been delivered (or dropped). */
  async flush(): Promise<void> {
    if (!this.enabled) return;
    while (this.queue.length || this.inflight.size) {
      if (this.queue.length) await this.kick();
      else await Promise.all([...this.inflight]);
    }
  }

  async shutdown() { await this.flush(); }
}

export const currentSpan = (): Span | undefined => {
  const s = store.getStore();
  return s instanceof NoopSpan ? undefined : s;
};
export const _store = store;
