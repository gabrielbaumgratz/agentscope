import { createServer, type Server } from "node:http";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import * as agentscope from "../src/index.js";

let server: Server;
let url = "";
let spans: any[] = [];
let traces: any[] = [];
let headers: any[] = [];
let failFirst = 0;
let status = 202;

beforeEach(async () => {
  spans = []; traces = []; headers = []; failFirst = 0; status = 202;
  server = createServer((req, res) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      headers.push(req.headers);
      if (failFirst > 0) { failFirst--; res.writeHead(503).end(); return; }
      if (status >= 400) { res.writeHead(status).end("{}"); return; }
      const body = JSON.parse(data);
      spans.push(...body.spans); traces.push(...body.traces);
      res.writeHead(202, { "content-type": "application/json" }).end("{}");
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(server.address() as any).port}`;
});
afterEach(() => new Promise<void>((r) => server.close(() => r())));

const init = (o: object = {}) => agentscope.init({ apiKey: "asc_test", endpoint: url, flushIntervalMs: 20, ...o });

describe("tracing", () => {
  it("nests spans, captures io and trace metadata", async () => {
    init({ environment: "test", promptVersion: "v9" });
    const search = agentscope.tool(async (q: string) => [q, "r2"], "search");
    const run = agentscope.observe(async (question: string) => {
      const hits = await search(question);
      await agentscope.span("chat", { kind: "llm", model: "gpt-4o" }, (s) => {
        s.setUsage({ inputTokens: 10, outputTokens: 5 }).setOutput("answer");
      });
      return `${question}:${hits.length}`;
    }, { name: "agent" });

    expect(await run("hi")).toBe("hi:2");
    await agentscope.flush();

    const by = Object.fromEntries(spans.map((s) => [s.name, s]));
    expect(Object.keys(by).sort()).toEqual(["agent", "chat", "search"]);
    expect(by.agent.parent_span_id).toBeNull();
    expect(by.search.parent_span_id).toBe(by.agent.span_id);
    expect(by.chat.parent_span_id).toBe(by.agent.span_id);
    expect(new Set(spans.map((s) => s.trace_id)).size).toBe(1);
    expect(by.search.kind).toBe("tool");
    expect(by.search.tool_name).toBe("search");
    expect(by.chat.input_tokens).toBe(10);
    expect(by.agent.output).toBe("hi:2");
    expect(traces[0]).toMatchObject({ environment: "test", prompt_version: "v9", output: "hi:2" });
    expect(headers[0].authorization).toBe("Bearer asc_test");
  });

  it("records errors and rethrows", async () => {
    init();
    const boom = agentscope.observe(async () => { throw new Error("bad thing"); }, { name: "boom" });
    await expect(boom()).rejects.toThrow("bad thing");
    await agentscope.flush();
    expect(spans[0]).toMatchObject({ status: "error", error: "Error: bad thing" });
  });

  it("keeps concurrent traces isolated", async () => {
    init();
    const child = agentscope.tool(async (n: number) => { await new Promise((r) => setTimeout(r, 5)); return n; }, "work");
    const main = agentscope.observe(async (n: number) => child(n), { name: "main" });
    await Promise.all([0, 1, 2, 3, 4].map(main));
    await agentscope.flush();
    expect(new Set(spans.map((s) => s.trace_id)).size).toBe(5);
    const parents = new Map(spans.filter((s) => !s.parent_span_id).map((s) => [s.span_id, s]));
    for (const c of spans.filter((s) => s.parent_span_id)) expect(c.trace_id).toBe(parents.get(c.parent_span_id).trace_id);
  });

  it("applies trace-level options on the root span", async () => {
    init();
    await agentscope.span("run", { kind: "agent", tags: ["a"], sessionId: "s1", userRef: "u1", metadata: { x: 1 } }, () => {});
    await agentscope.flush();
    expect(traces[0]).toMatchObject({ tags: ["a"], session_id: "s1", user_ref: "u1", metadata: { x: 1 } });
  });

  it("retries 5xx, drops 4xx, survives unreachable servers", async () => {
    init({ maxRetries: 3 });
    failFirst = 2;
    await agentscope.span("x", {}, () => {});
    await agentscope.flush();
    expect(spans).toHaveLength(1);
    expect(agentscope.getTracer().dropped).toBe(0);

    status = 401;
    const t = init();
    await agentscope.span("y", {}, () => {});
    await agentscope.flush();
    expect(t.dropped).toBeGreaterThan(0);

    init({ endpoint: "http://127.0.0.1:9", maxRetries: 0, timeoutMs: 300 });
    const f = agentscope.observe(async () => 42, { name: "f" });
    expect(await f()).toBe(42);
    await agentscope.flush();
  });

  it("is a no-op when not configured", async () => {
    agentscope.init({ apiKey: "" });
    const f = agentscope.observe(async (x: number) => x * 2);
    expect(await f(2)).toBe(4);
    await agentscope.flush();
    expect(spans).toHaveLength(0);
  });

  it("serialises odd values safely", () => {
    const circular: any = { a: 1 }; circular.self = circular;
    expect(JSON.stringify(agentscope.safe({ n: 1n, d: new Date(0), e: new Error("x"), c: circular }))).toContain("max depth");
  });
});

describe("integrations", () => {
  it("wraps OpenAI (plain + streaming + error)", async () => {
    const t = init();
    const client: any = agentscope.wrapOpenAI({
      chat: { completions: {
        create: async (p: any) => {
          if (p.model === "bad") throw new Error("rate limited");
          if (p.stream) {
            return (async function* () {
              yield { choices: [{ delta: { content: "Hel" } }] };
              yield { choices: [{ delta: { content: "lo" } }] };
              yield { choices: [], usage: { prompt_tokens: 7, completion_tokens: 2 } };
            })();
          }
          return { model: "gpt-4o-2024", choices: [{ message: { content: "hello" } }], usage: { prompt_tokens: 11, completion_tokens: 3 } };
        },
      } },
    }, t);
    const messages = [{ role: "user", content: "hi" }];
    await agentscope.span("agent", { kind: "agent" }, async () => {
      const r = await client.chat.completions.create({ model: "gpt-4o", messages, temperature: 0.2 });
      expect(r.choices[0].message.content).toBe("hello");
      const stream = await client.chat.completions.create({ model: "gpt-4o", messages, stream: true });
      const chunks = []; for await (const c of stream) chunks.push(c);
      expect(chunks).toHaveLength(3);
    });
    await expect(client.chat.completions.create({ model: "bad", messages })).rejects.toThrow("rate limited");
    await agentscope.flush();
    const llm = spans.filter((s) => s.kind === "llm");
    expect(llm).toHaveLength(3);
    const plain = llm.find((s) => s.input_tokens === 11);
    expect(plain.output).toBe("hello");
    expect(plain.parent_span_id).toBeTruthy();
    expect(plain.input.messages).toEqual(messages);
    const streamed = llm.find((s) => s.input_tokens === 7);
    expect(streamed.output).toBe("Hello");
    expect(llm.find((s) => s.status === "error")).toBeTruthy();
  });

  it("wraps Anthropic", async () => {
    const t = init();
    const client: any = agentscope.wrapAnthropic({
      messages: { create: async (_p: unknown) => ({ model: "claude-x", content: [{ type: "text", text: "bonjour" }, { type: "tool_use", name: "calc", input: { a: 1 } }], usage: { input_tokens: 20, output_tokens: 8 } }) },
    }, t);
    await client.messages.create({ model: "claude-x", system: "be brief", max_tokens: 10, messages: [{ role: "user", content: "salut" }] });
    await agentscope.flush();
    const s = spans[0];
    expect(s.input.messages[0]).toEqual({ role: "system", content: "be brief" });
    expect(s.output.tool_calls[0].name).toBe("calc");
    expect(s.input_tokens).toBe(20);
  });
});
