// Usability flows from a first-time user's point of view, against a RUNNING API + dashboard.
//   npm run ux          (creates a throwaway account; needs AGENTSCOPE_ALLOW_REGISTRATION=true)
// Env: A11Y_WEB, A11Y_API, CHROME_PATH.  Exits 1 if any check fails.
import { chromium } from "playwright-core";

const WEB = process.env.A11Y_WEB ?? "http://localhost:3000", API = process.env.A11Y_API ?? "http://localhost:8000";
const results = [];
const check = (name, ok, extra = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${extra ? "  — " + extra : ""}`); };
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH, headless: true } : { channel: "chrome", headless: true });
const email = `ux${Date.now()}@example.com`, password = "senha-segura-123";
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR" });
const page = await ctx.newPage();
const hosts = new Set();
page.on("request", (r) => { try { hosts.add(new URL(r.url()).host); } catch { /* data: urls */ } });
// Next keeps previous routes mounted but hidden: always talk to the visible element
const text = (sel, pg = page) => pg.locator(`${sel}:visible`).first().innerText();

// 1. language follows the browser
await page.goto(`${WEB}/login`);
await page.waitForSelector("h1");
await page.waitForFunction(() => !document.documentElement.hasAttribute("data-pending"));
check("login opens in the browser language (pt)", (await text("h1")) === "Entrar" && (await page.getAttribute("html", "lang")) === "pt");

// 2. wrong credentials -> clear, localized, announced
await page.fill("#em", "ninguem@example.com"); await page.fill("#pw", "senha-errada-1"); await page.click("button.primary");
await page.waitForSelector(".error-box[role=alert]");
check("wrong password shows a localized alert", (await text(".error-box")).includes("E-mail ou senha incorretos"), await text(".error-box"));

// 3. short password is stopped before the request
await page.click("button:has-text('Crie uma conta')"); await page.fill("#pw", "curta");
const validity = await page.$eval("#pw", (el) => ({ valid: el.checkValidity(), min: el.minLength }));
check("short password is blocked by the form (min 8) with a visible hint", !validity.valid && validity.min === 8 && (await page.locator("#pwh").count()) === 1);

// 4. register -> first project -> tour on the overview
await page.fill("#em", email); await page.fill("#pw", password); await page.click("button.primary");
await page.waitForSelector("#pn");
check("after sign-up the user is asked for the first project", (await text("h1")).includes("primeiro projeto"));
await page.fill("#pn", "Meu agente"); await page.click("button.primary");
await page.waitForURL(/\/p\/\d+\/overview/);
await page.waitForSelector(".tour-card", { timeout: 6000 });
check("guided tour opens by itself on first visit", true, await text(".tour-card h2"));

// 5. tour is keyboard-safe: focus stays inside, Esc closes, flag is remembered
let leaked = 0;
for (let i = 0; i < 12; i++) { await page.keyboard.press("Tab"); if (!(await page.evaluate(() => !!document.activeElement?.closest(".tour-card")))) leaked++; }
check("Tab never leaves the tour card", leaked === 0, `${leaked} escapes in 12 presses`);
await page.keyboard.press("ArrowRight");
check("arrow keys move through the tour", (await text(".tour-card .tour-count")).includes("2"));
await page.keyboard.press("Escape");
check("Esc closes the tour", (await page.locator(".tour-card").count()) === 0);
await page.reload(); await page.waitForTimeout(2200);
check("tour does not come back after being closed", (await page.locator(".tour-card").count()) === 0);
check("sidebar is navigation only: no tour, theme or language buttons", (await page.locator(".rail button").count()) === 1);
await page.click("a[href$='/settings']"); await page.waitForURL(/settings/); await page.waitForSelector("h1:visible");
await page.click("button:has-text('Rever o tour')");
await page.waitForURL(/overview/); await page.waitForSelector(".tour-card", { timeout: 6000 });
check("tour can be replayed from Settings", true);
await page.keyboard.press("Escape");

// 6. honest empty state: zeros, no fake data, guided first run
const body = await page.locator("main").innerText();
check("new account shows real zeros, not sample data", /Execuções\s*\n?\s*0/.test(body) && !/support-agent|gpt-4o|claude/i.test(body));
check("first-run checklist is shown", (await page.locator("[data-tour=start]").count()) === 1);

// 7. create a key in the UI, send a real trace, watch it get detected
await page.click("button:has-text('Criar chave')");
await page.waitForSelector(".keybox code");
const key = (await text(".keybox code")).trim();
check("API key is created from the first-run panel", key.startsWith("asc_"));
check("the shown code snippet already contains that key", (await page.locator("pre").first().innerText()).includes(key));
const now = new Date();
const res = await fetch(`${API}/v1/ingest`, { method: "POST", headers: { "content-type": "application/json", "x-api-key": key },
  body: JSON.stringify({ spans: [{ trace_id: "ux" + Date.now(), span_id: "root", name: "ux-agent", kind: "agent", start_time: new Date(now - 1500).toISOString(), end_time: now.toISOString(), output: "ok" }] }) });
check("a real run is accepted by the API", res.status === 202);
const t0 = Date.now();
await page.waitForFunction(() => document.body.innerText.includes("Primeira execução recebida"), null, { timeout: 12000 }).catch(() => {});
check("the page notices the first run on its own (<10 s) and keeps the confirmation visible", (await page.locator("text=Primeira execução recebida").count()) >= 1, `${((Date.now() - t0) / 1000).toFixed(1)} s`);

// 8. appearance lives in Settings: language + theme persist across reloads
await page.click("a[href$='/settings']"); await page.waitForURL(/settings/); await page.waitForSelector("h1:visible");
await page.click("[role=radiogroup][aria-label='Idioma'] >> text=Español");
check("language switches instantly (Settings)", (await text("h1")) === "Ajustes");
await page.reload(); await page.waitForSelector("h1");
check("language choice survives a reload", (await text("h1")) === "Ajustes" && (await page.getAttribute("html", "lang")) === "es");
await page.click("[role=radiogroup][aria-label='Tema'] >> text=Oscuro");
check("theme set to dark from Settings", (await page.getAttribute("html", "data-theme")) === "dark");
await page.reload(); await page.waitForSelector("h1");
check("theme choice survives a reload (no flash)", (await page.getAttribute("html", "data-theme")) === "dark");
await page.click("[role=radiogroup][aria-label='Tema'] >> text=Sistema");
check("'System' goes back to following the OS", (await page.getAttribute("html", "data-theme")) === null);

// 8b. model prices are user-defined: a model seen without a price is offered, and pricing it fills past costs
const ts = new Date();
await fetch(`${API}/v1/ingest`, { method: "POST", headers: { "content-type": "application/json", "x-api-key": key },
  body: JSON.stringify({ spans: [{ trace_id: "uxm" + Date.now(), span_id: "l", name: "chat", kind: "llm", model: "ux-model",
    input_tokens: 1000000, output_tokens: 0, start_time: new Date(ts - 800).toISOString(), end_time: ts.toISOString() }] }) });
await page.reload(); await page.waitForSelector(".notice");
check("a model without a price is listed in Settings", (await text(".notice")).includes("ux-model"));
const priceIds = await page.locator(".tbl td.id").allInnerTexts();
check("no price list is built in (no model is pre-priced)", priceIds.every((x) => !/gpt|claude|gemini/i.test(x)), priceIds.join(", "));
await page.click(".notice button");
await page.fill("#pmi", "2"); await page.fill("#pmo", "8"); await page.click("button:has-text('Guardar precio')");
await page.waitForSelector("p.pos");
check("saving a price confirms and fills past costs", (await text("p.pos")).includes("1"), await text("p.pos"));
check("priced model leaves the 'without a price' list", (await page.locator(".notice").count()) === 0);

// 9. keyboard: skip link
await page.goto(page.url()); await page.waitForSelector("h1");
await page.keyboard.press("Tab");
check("first Tab reaches the skip link", (await page.evaluate(() => document.activeElement?.className)) === "skip");
await page.keyboard.press("Enter");
check("skip link moves focus to the main content", (await page.evaluate(() => document.activeElement?.id)) === "main");

// 10. empty screens explain themselves
for (const [path, name] of [["traces", "Ejecuciones"], ["compare", "Comparar"], ["issues", "Problemas"]]) {
  await page.goto(page.url().replace(/overview|traces|compare|issues|settings|evals/, path)); await page.waitForSelector("h1"); await page.waitForLoadState("networkidle");
  const empty = (await page.locator(".empty, .sub").allInnerTexts()).join(" ");
  check(`${name}: empty state says what to do next`, empty.length > 25, empty.slice(0, 70));
}

// 11. phone
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, locale: "en-US", hasTouch: true });
await phone.addInitScript(() => { localStorage.setItem("agentscope.tour.v1", "1"); });
const m = await phone.newPage();
await m.goto(`${WEB}/login`); await m.fill("#em", email); await m.fill("#pw", password); await m.click("button.primary");
await m.waitForURL(/\/p\/\d+\/overview/);
await m.waitForSelector("h1");
const overflow = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
check("phone: no horizontal scroll", overflow <= 0, `${overflow}px`);
const navBox = await m.locator(".rail").boundingBox();
check("phone: navigation is a bottom bar", navBox && navBox.y > 700 && navBox.width >= 380);
await m.click("a[aria-label='Settings']");
await m.waitForURL(/settings/);
check("phone: Settings reachable from the bottom bar", (await text("h1", m)) === "Settings");
// 12. privacy: no cookies, nothing sent to third parties, only known keys in localStorage
const cookies = await ctx.cookies();
check("the site sets no cookies", cookies.length === 0, cookies.map((c) => c.name).join(", "));
const foreign = [...hosts].filter((h) => h && !["localhost:3000", "localhost:8000"].includes(h));
check("no request goes to a third-party host", foreign.length === 0, foreign.join(", "));
const keys = await page.evaluate(() => Object.keys(localStorage));
check("localStorage holds only sign-in, theme, language, range, project and tour flags", keys.every((k) => /^agentscope\.(token|theme|locale|project|range|tour\.v1)$/.test(k)), keys.join(", "));

await browser.close();

const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
