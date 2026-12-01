// Regenerates every README screenshot from a RUNNING app seeded with the sample data.
//   python backend/scripts/seed_demo.py   then   npm run screenshots
// Env: A11Y_WEB, A11Y_API, CHROME_PATH.
import { chromium } from "playwright-core";
import { fileURLToPath } from "node:url";

const WEB = process.env.A11Y_WEB ?? "http://localhost:3000", API = process.env.A11Y_API ?? "http://localhost:8000";
const OUT = fileURLToPath(new URL("../../docs/screenshots/", import.meta.url));

async function call(path, { method = "GET", token, body } = {}) {
  const r = await fetch(API + path, {
    method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}`);
  return r.json();
}

const demo = (await call("/v1/auth/login", { method: "POST", body: { email: "demo@agentscope.dev", password: "demo-password" } })).access_token;
const pid = (await call("/v1/projects", { token: demo }))[0].id;
const loop = (await call(`/v1/projects/${pid}/issues?limit=1&type=tool_loop`, { token: demo }))[0].trace_id;
// a brand-new account, for the screens that only an empty project shows
const fresh = (await call("/v1/auth/register", { method: "POST", body: { email: `shots${Date.now()}@example.com`, password: "senha-segura-123" } })).access_token;
const emptyPid = (await call("/v1/projects", { method: "POST", token: fresh, body: { name: "Agente de suporte" } })).id;

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });

async function open({ token, theme = "dark", tourSeen = true }) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR" });
  await ctx.addInitScript(([t, th, seen]) => {
    if (t) localStorage.setItem("agentscope.token", t);
    localStorage.setItem("agentscope.theme", th);
    if (seen) localStorage.setItem("agentscope.tour.v1", "1");
  }, [token ?? "", theme, tourSeen]);
  return ctx.newPage();
}
async function shot(page, path, name, { ready, fullPage = false } = {}) {
  await page.goto(WEB + path, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-pending"));
  if (ready) await ready(page);
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${OUT}${name}.png`, fullPage });
  console.log("saved", name);
}

for (const theme of ["dark", "light"]) {
  const p = await open({ theme });
  await shot(p, "/login", `login-${theme}`, { ready: (pg) => pg.waitForSelector(".ld-badge[data-on]", { timeout: 20000 }) });
  await p.context().close();
  const d = await open({ token: demo, theme });
  await shot(d, `/p/${pid}/overview`, `overview-${theme}`, { ready: (pg) => pg.waitForSelector(".chart svg") });
  await d.context().close();
}
const d = await open({ token: demo });
await shot(d, `/p/${pid}/traces/${loop}`, "trace-dark", { ready: (pg) => pg.waitForSelector(".wf-row") });
await shot(d, `/p/${pid}/issues`, "issues-dark", { ready: (pg) => pg.waitForSelector(".tbl tbody tr") });
await shot(d, `/p/${pid}/compare`, "compare-dark", { ready: (pg) => pg.waitForSelector(".tbl tbody tr") });
await shot(d, `/p/${pid}/settings`, "settings-dark", { ready: (pg) => pg.waitForSelector("[role=radiogroup]"), fullPage: true });
await d.context().close();

const t = await open({ token: fresh, theme: "light", tourSeen: false });
await shot(t, `/p/${emptyPid}/overview`, "tour", {
  ready: async (pg) => {
    await pg.waitForSelector(".tour-card", { timeout: 8000 });
    for (let i = 0; i < 8; i++) { await pg.click(".tour-card .btn.primary"); await pg.waitForTimeout(250); }
  },
});
await t.click(".tour-card .btn:not(.primary)");
await t.waitForTimeout(500);
await t.evaluate(() => window.scrollTo(0, 0));
await t.screenshot({ path: `${OUT}primeiros-passos.png` });
console.log("saved primeiros-passos");
await browser.close();
