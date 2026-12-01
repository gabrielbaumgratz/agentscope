// Records the README demo video by driving the real app, then builds MP4 + GIF with FFmpeg.
//   API + dashboard running, sample data seeded (python backend/scripts/seed_demo.py), ffmpeg on PATH:
//   npm run demo-video
// The "first run arriving" part is real: a trace is sent to the API while recording.
// Env: A11Y_WEB, A11Y_API, CHROME_PATH.
import { chromium } from "playwright-core";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const WEB = process.env.A11Y_WEB ?? "http://localhost:3000", API = process.env.A11Y_API ?? "http://localhost:8000";
const OUT = fileURLToPath(new URL("../../docs/video/", import.meta.url));
const FRAMES = mkdtempSync(join(tmpdir(), "agentscope-demo-"));
mkdirSync(OUT, { recursive: true });

async function call(path, { method = "GET", token, key, body } = {}) {
  const r = await fetch(API + path, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(key ? { "x-api-key": key } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${path} -> ${r.status}`);
  return r.json();
}
const demoToken = (await call("/v1/auth/login", { method: "POST", body: { email: "demo@agentscope.dev", password: "demo-password" } })).access_token;
const demoPid = (await call("/v1/projects", { token: demoToken }))[0].id;

/** One run of an agent stuck calling the same tool: what the viewer sees being detected. */
function stuckRun() {
  const id = "demo" + Date.now();
  let t = Date.now() - 9000;
  const spans = [];
  const add = (spanId, name, kind, ms, extra = {}) => {
    spans.push({ trace_id: id, span_id: spanId, parent_span_id: spanId === "root" ? null : "root", name, kind,
      start_time: new Date(t).toISOString(), end_time: new Date(t + ms).toISOString(), ...extra });
    t += ms + 40;
  };
  const messages = [{ role: "system", content: "Você é um agente de suporte." }, { role: "user", content: "Onde está meu pedido #4821?" }];
  for (let i = 0; i < 4; i++) {
    add(`l${i}`, "claude.chat", "llm", 900, { model: "claude-sonnet-4", input: { messages }, output: "Vou procurar o pedido.", input_tokens: 620 + i * 90, output_tokens: 60 });
    add(`t${i}`, "search_orders", "tool", 380, { input: { pedido: "4821" }, output: { resultados: [] } });
  }
  const start = new Date(Date.now() - 9100).toISOString();
  spans.unshift({ trace_id: id, span_id: "root", name: "agente-de-suporte", kind: "agent", start_time: start,
    end_time: new Date(t).toISOString(), input: "Onde está meu pedido #4821?", output: "Não encontrei o pedido." });
  return { traces: [{ trace_id: id, prompt_version: "v1" }], spans };
}

const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" });
const ctx = await browser.newContext({ viewport: { width: 1440, height: 810 }, locale: "pt-BR" });
await ctx.addInitScript(() => {
  if (!localStorage.getItem("agentscope.theme")) localStorage.setItem("agentscope.theme", "dark");
  // recording overlay (cursor + caption). Lives on <html>, outside React's tree.
  const boot = () => {
    if (document.getElementById("rec-cursor")) return;
    const el = (id, css) => { const d = document.createElement("div"); d.id = id; d.style.cssText = css; document.documentElement.appendChild(d); return d; };
    const cur = el("rec-cursor", "position:fixed;z-index:2147483647;width:18px;height:18px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid #61b87e;pointer-events:none;transform:translate(-50%,-50%);transition:width .12s,height .12s;left:-40px;top:-40px");
    const cap = el("rec-caption", "position:fixed;z-index:2147483646;left:50%;bottom:24px;transform:translateX(-50%);width:max-content;max-width:640px;padding:12px 22px;border-radius:8px;background:#183020;color:#f4f1e8;font:600 22px/1.35 'Segoe UI',system-ui,sans-serif;text-align:center;pointer-events:none;box-shadow:0 8px 28px rgba(0,0,0,.45)");
    const paint = () => { const t = sessionStorage.getItem("rec.caption") || ""; cap.textContent = t; cap.style.display = t ? "block" : "none"; cap.style.left = sessionStorage.getItem("rec.at") || "50%"; };
    paint(); addEventListener("rec", paint);
    addEventListener("mousemove", (e) => { cur.style.left = e.clientX + "px"; cur.style.top = e.clientY + "px"; }, true);
    addEventListener("mousedown", () => { cur.style.width = cur.style.height = "32px"; }, true);
    addEventListener("mouseup", () => { cur.style.width = cur.style.height = "18px"; }, true);
  };
  if (document.readyState === "complete") boot(); else addEventListener("load", boot);
});
const page = await ctx.newPage();
const wait = (ms) => page.waitForTimeout(ms);
const caption = (text, at = "50%") => page.evaluate(([t, x]) => { sessionStorage.setItem("rec.caption", t); sessionStorage.setItem("rec.at", x); dispatchEvent(new Event("rec")); }, [text, at]);
/** Bring the timeline (the point of the scene) to the top of the screen. */
async function showTimeline() {
  await page.evaluate(() => {
    const el = document.querySelector(".wf").closest("section");
    window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 18, behavior: "smooth" });
  });
  await wait(1100);
}
async function tap(selector) {
  const el = page.locator(selector).locator("visible=true").first();
  await el.scrollIntoViewIfNeeded();
  const b = await el.boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 22 });
  await wait(220);
  await page.mouse.down(); await wait(90); await page.mouse.up();
}
async function type(selector, text) { await tap(selector); await page.keyboard.type(text, { delay: 28 }); }
async function go(path) {
  await page.goto(WEB + path, { waitUntil: "networkidle" });
  await page.waitForFunction(() => !document.documentElement.hasAttribute("data-pending"));
}

// ---- screencast: Chrome sends a frame on every repaint, with its timestamp ----
const cdp = await ctx.newCDPSession(page);
const frames = [];
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
  writeFileSync(join(FRAMES, file), Buffer.from(data, "base64"));
  frames.push({ file, at: metadata.timestamp });
  await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {});
});

await go("/login");
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 88, maxWidth: 1280, maxHeight: 720, everyNthFrame: 1 });

// 1. what it is
await caption("AgentScope: veja onde seu agente de IA travou, errou ou saiu caro", "75%");
await wait(9500);

// 2. sign up, first project, tour
await caption("Crie sua conta e o primeiro projeto", "75%");
await tap("button:has-text('Crie uma conta')");
await type("#em", `video${Date.now()}@exemplo.com`);
await type("#pw", "senha-segura-123");
await tap("button.primary");
await page.waitForSelector("#pn");
await type("#pn", "Agente de suporte");
await tap("button.primary");
await page.waitForSelector(".tour-card", { timeout: 10000 });
await caption("No primeiro acesso, um tour explica cada parte");
await wait(2300);
for (let i = 0; i < 2; i++) { await tap(".tour-card .btn.primary"); await wait(1700); }
await tap(".tour-card .btn:not(.primary)");
await wait(700);

// 3. real first run
await caption("Crie a chave de API com um clique: o código já vem preenchido");
await tap("button:has-text('Criar chave')");
await page.waitForSelector(".keybox code");
const key = (await page.locator(".keybox code").innerText()).trim();
await wait(3200);
await caption("Rode seu agente. A primeira execução aparece sozinha");
await wait(1200);
const token = await page.evaluate(() => localStorage.getItem("agentscope.token"));
const newPid = Number(new URL(page.url()).pathname.split("/")[2]);
await call(`/v1/projects/${newPid}/prices`, { method: "PUT", token, body: { model: "claude-sonnet-4", input_per_mtok: 3, output_per_mtok: 15 } });
await call("/v1/ingest", { method: "POST", key, body: stuckRun() });
await page.waitForSelector("text=Primeira execução recebida", { timeout: 15000 });
await wait(2600);
await tap("a:has-text('Abrir em Execuções')");
await page.waitForSelector(".tbl tbody tr");
await wait(1500);
await tap(".tbl tbody tr a.name");
await page.waitForSelector(".wf-row");
await wait(1600);
await showTimeline();
await caption("O loop é detectado: a mesma ferramenta, 4 vezes, marcada na linha do tempo");
await wait(4800);
await caption("Clique em qualquer passo para ver entrada, saída, tokens e custo");
await tap(".wf-row:nth-of-type(4)");
await wait(3800);

// 4. a project with history (sample data)
await caption("");
await page.evaluate((t) => { localStorage.setItem("agentscope.token", t); }, demoToken);
await go(`/p/${demoPid}/overview`);
await page.waitForSelector(".chart svg");
await caption("Com histórico, a saúde do agente em uma tela (dados de exemplo)");
await wait(3600);
await tap("button.kpi:has-text('Latência p95')");
await wait(1700);
await tap("button.kpi:has-text('Custo')");
await wait(1900);
await caption("Os problemas mais graves ficam a um clique");
await tap("[data-tour=attention] .rows a");
await page.waitForSelector(".wf-row");
await wait(900);
await showTimeline();
await wait(3400);

// 5. compare + settings
await tap("a[aria-label='Comparar']");
await page.waitForSelector(".tbl tbody tr");
await caption("Mudou o prompt? Compare as versões com números");
await wait(4800);
await tap("a[aria-label='Configurações']");
await page.waitForSelector("[role=radiogroup]");
await caption("Tema claro ou escuro, em português, inglês ou espanhol");
await wait(900);
await tap("[role=radiogroup][aria-label='Tema'] >> text=Claro");
await wait(1600);
await tap("[role=radiogroup][aria-label='Idioma'] >> text=Español");
await wait(1800);
await tap("[role=radiogroup][aria-label='Idioma'] >> text=Português");
await wait(1200);

// 6. end card
await caption("");
await page.evaluate(() => {
  const d = document.createElement("div");
  d.style.cssText = "position:fixed;inset:0;z-index:2147483647;background:#183020;color:#f4f1e8;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:'Segoe UI',system-ui,sans-serif";
  d.innerHTML = "<div style='font-size:58px;font-weight:700'>AgentScope</div><div style='font-size:24px'>Observabilidade para agentes de IA. Grátis e de código aberto.</div><div style='font-size:18px;opacity:.8;margin-top:18px'>Feito por Gabriel Baumgratz · gabrielbaumgratz.com.br</div>";
  document.documentElement.appendChild(d);
});
await wait(3800);
await cdp.send("Page.stopScreencast");
await wait(300);
await browser.close();

// ---- encode ----
const lines = [];
for (let i = 0; i < frames.length; i++) {
  const dur = i + 1 < frames.length ? Math.max(frames[i + 1].at - frames[i].at, 0.01) : 2.5;
  lines.push(`file '${frames[i].file}'`, `duration ${dur.toFixed(4)}`);
}
lines.push(`file '${frames.at(-1).file}'`);
writeFileSync(join(FRAMES, "list.txt"), lines.join("\n"));
const mp4 = join(OUT, "demo.mp4"), gif = join(OUT, "demo.gif");
const ff = (args) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
ff(["-f", "concat", "-safe", "0", "-i", join(FRAMES, "list.txt"), "-vf", "fps=30,scale=1280:720,format=yuv420p", "-c:v", "libx264", "-crf", "24", "-preset", "slow", "-movflags", "+faststart", mp4]);
ff(["-i", mp4, "-vf", "fps=7,scale=960:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle", gif]);
const mb = (f) => (statSync(f).size / 1048576).toFixed(1);
console.log(`frames ${frames.length} | demo.mp4 ${mb(mp4)} MB | demo.gif ${mb(gif)} MB | frames in ${FRAMES}`);
