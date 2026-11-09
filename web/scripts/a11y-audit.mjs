// Accessibility + usability audit: axe (WCAG 2.2 AA) on every screen x theme x viewport, keyboard focus walk,
// overflow, touch targets, titles, console errors. Exits 1 on any serious/critical violation.
//
//   AgentScope API + dashboard running, with at least one project (e.g. after backend/scripts/seed_demo.py):
//   npm run a11y
// Env: A11Y_WEB, A11Y_API, A11Y_EMAIL, A11Y_PASSWORD, CHROME_PATH, A11Y_ONLY (e.g. login,settings) (default: the installed Google Chrome).
import { chromium } from "playwright-core";
import AxeBuilder from "@axe-core/playwright";

const WEB = process.env.A11Y_WEB ?? "http://localhost:3000", API = process.env.A11Y_API ?? "http://localhost:8000";
const login = await (await fetch(`${API}/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" },
  body: JSON.stringify({ email: process.env.A11Y_EMAIL ?? "demo@agentscope.dev", password: process.env.A11Y_PASSWORD ?? "demo-password" }) })).json();
const H = { Authorization: `Bearer ${login.access_token}` };
const projects = await (await fetch(`${API}/v1/projects`, { headers: H })).json();
const pid = projects[0].id;
const issue = (await (await fetch(`${API}/v1/projects/${pid}/issues?limit=1&type=tool_loop`, { headers: H })).json())[0];
const tid = issue.trace_id;

const pages = [
  ["login", "/login", false], ["overview", `/p/${pid}/overview`, true], ["traces", `/p/${pid}/traces`, true],
  ["trace-detail", `/p/${pid}/traces/${tid}`, true], ["issues", `/p/${pid}/issues`, true],
  ["compare", `/p/${pid}/compare`, true], ["evals", `/p/${pid}/evals`, true], ["settings", `/p/${pid}/settings`, true],
];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: "chrome", headless: true });
const out = { axe: [], layout: [], focus: [], titles: {} };

for (const theme of ["dark", "light"]) {
  for (const [vp, w, h] of [["desktop", 1440, 900], ["mobile", 390, 844]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, locale: "en-US" });
    await ctx.addInitScript(([t, theme]) => {
      localStorage.setItem("agentscope.token", t); localStorage.setItem("agentscope.theme", theme);
      localStorage.setItem("agentscope.locale", "en"); localStorage.setItem("agentscope.tour.v1", "1");
    }, [login.access_token, theme]);
    for (const [name, path, auth] of pages) {
      if (process.env.A11Y_ONLY && !process.env.A11Y_ONLY.split(",").includes(name)) continue;
      const page = await ctx.newPage();
      const errors = [];
      page.on("console", (m) => m.type() === "error" && errors.push(m.text().slice(0, 140)));
      page.on("pageerror", (e) => errors.push("pageerror: " + e.message.slice(0, 140)));
      if (name === "login") await page.addInitScript(() => localStorage.removeItem("agentscope.token"));
      await page.goto(WEB + path, { waitUntil: "networkidle" });
      await page.waitForTimeout(1200);
      // The login illustration is decorative (aria-hidden) and fades in; measuring it mid-fade gives a false
      // low-contrast reading. Its resting colours are the same tokens checked everywhere else.
      const r = await new AxeBuilder({ page }).exclude(".loopdemo").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
      for (const v of r.violations) out.axe.push({ theme, vp, page: name, id: v.id, impact: v.impact, n: v.nodes.length,
        help: v.help, sample: v.nodes[0].target.join(" ").slice(0, 90), html: v.nodes[0].html.slice(0, 110) });
      const lay = await page.evaluate(() => {
        const small = [...document.querySelectorAll("a,button,input,select,textarea,[role=tab],[role=option]")].filter((e) => {
          const b = e.getBoundingClientRect(); return b.width > 0 && b.height > 0 && (b.width < 24 || b.height < 24); });
        return { overflowX: document.documentElement.scrollWidth - innerWidth, title: document.title, lang: document.documentElement.lang,
          h1: document.querySelectorAll("h1").length, main: !!document.querySelector("main"), skip: !!document.querySelector("a[href^='#']"),
          small: small.slice(0, 4).map((e) => (e.getAttribute("aria-label") || e.textContent || e.tagName).trim().slice(0, 24)), smallN: small.length };
      });
      out.layout.push({ theme, vp, page: name, ...lay, errors });
      if (theme === "dark" && vp === "desktop") out.titles[name] = lay.title;
      if (theme === "dark" && vp === "desktop") {
        // keyboard walk: is there a visible focus indicator on each stop?
        const stops = [];
        for (let i = 0; i < 25; i++) {
          await page.keyboard.press("Tab");
          stops.push(await page.evaluate(() => {
            const e = document.activeElement; if (!e || e === document.body) return null;
            const cs = getComputedStyle(e);
            const ring = (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== "none";
            return { tag: e.tagName.toLowerCase(), name: (e.getAttribute("aria-label") || e.textContent || e.id || "").trim().slice(0, 22), ring };
          }));
        }
        const seen = stops.filter(Boolean);
        out.focus.push({ page: name, stops: seen.length, noRing: seen.filter((s) => !s.ring).map((s) => `${s.tag}:${s.name}`).slice(0, 6) });
      }
      await page.close();
    }
    await ctx.close();
  }
}
await browser.close();

const fmt = (o) => JSON.stringify(o);
console.log("=== AXE (violations, deduped by page/id)");
const seen = new Set();
for (const v of out.axe) { const k = `${v.page}|${v.id}`; if (seen.has(k)) continue; seen.add(k);
  console.log(`[${v.impact}] ${v.page} (${v.theme}/${v.vp}) ${v.id} x${v.n}: ${v.help}\n    ${v.sample}  ${v.html}`); }
if (!out.axe.length) console.log("none");
console.log("\n=== LAYOUT");
for (const l of out.layout) if (l.overflowX > 0 || l.errors.length || l.h1 !== 1 || !l.main)
  console.log(fmt({ page: l.page, theme: l.theme, vp: l.vp, overflowX: l.overflowX, h1: l.h1, main: l.main, errors: l.errors }));
console.log("titles:", fmt(out.titles));
const m = out.layout.filter((l) => l.vp === "mobile" && l.theme === "dark").map((l) => `${l.page}:${l.smallN}`);
console.log("elements <24px on mobile:", m.join(" "));
console.log("\n=== KEYBOARD FOCUS");
for (const f of out.focus) console.log(fmt(f));

const bad = out.axe.filter((v) => v.impact === "serious" || v.impact === "critical");
const keyboardGaps = out.focus.filter((f) => f.noRing.length);
console.log(`
${bad.length} serious/critical violation(s), ${keyboardGaps.length} page(s) with focus stops lacking a visible ring`);
process.exit(bad.length || keyboardGaps.length ? 1 : 0);
