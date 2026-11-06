// Run after `npm run build` in sdk/typescript:
//   AGENTSCOPE_API_KEY=asc_... node examples/typescript_agent.mjs
import * as agentscope from "../sdk/typescript/dist/index.js";

const tracer = agentscope.init({
  apiKey: process.env.AGENTSCOPE_API_KEY,
  endpoint: process.env.AGENTSCOPE_ENDPOINT ?? "http://localhost:8000",
  environment: "example",
  promptVersion: "ts-v1",
});

// A stand-in OpenAI client: replace with `new OpenAI()`.
const fakeOpenAI = {
  chat: { completions: { create: async (p) => ({
    model: p.model,
    choices: [{ message: { content: "Your order ships tomorrow." } }],
    usage: { prompt_tokens: 120, completion_tokens: 14 },
  }) } },
};
const openai = agentscope.wrapOpenAI(fakeOpenAI, tracer);

const lookupOrder = agentscope.tool(async (id) => ({ id, status: "packed" }), "lookup_order");

const agent = agentscope.observe(async (question) => {
  await lookupOrder("4821");
  const r = await openai.chat.completions.create({
    model: "gpt-4o-mini",
    messages: [{ role: "user", content: question }],
  });
  return r.choices[0].message.content;
}, { name: "ts-support-agent", tags: ["example"] });

console.log(await agent("Where is my order?"));
await agentscope.flush();
console.log("Sent.");
