"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, tokenStore } from "@/lib/api";
import { LangSwitcher, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { Credit, Mark, ThemeToggle } from "@/components/ui";
import { LoopDemo } from "@/components/LoopDemo";

const SNIPPET = `import agentscope
agentscope.init(api_key="asc_…")
@agentscope.observe()   # one decorator per agent`;

export default function Login() {
  const router = useRouter();
  const { t } = useT();
  usePageTitle(t("login.signin"));
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setErr(null);
    try {
      const r = await api<{ access_token: string }>(`/v1/auth/${mode}`, { method: "POST", body: { email, password } });
      tokenStore.set(r.access_token);
      router.replace("/");
    } catch (e2) { setErr((e2 as Error).message); } finally { setBusy(false); }
  }

  return (
    <main className="auth" style={{ position: "relative" }}>
      <LangSwitcher className="lang-corner" direction="down" />
      <ThemeToggle className="theme-corner" tip={false} />
      <section className="left">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Mark size={30} /><strong style={{ fontSize: 16 }}>AgentScope</strong></div>
        <div className="pitch">
          <p className="big">{t("login.headline")}</p>
          <p className="lead">{t("login.body")}</p>
          <ul className="points">
            <li>{t("login.b1")}</li>
            <li>{t("login.b2")}</li>
            <li>{t("login.b3")}</li>
          </ul>
          <LoopDemo />
          <div className="how">
            <p>{t("login.how")} <span className="muted">{t("login.free")}</span></p>
            <pre className="codeblock snippet" aria-label={t("login.sdkExample")}>{SNIPPET}</pre>
          </div>
        </div>
        <Credit className="credit-left" />
      </section>
      <section className="right">
        <form onSubmit={submit}>
          <div className="hero-mobile">
            <Mark size={34} />
            <p className="big">{t("login.headline")}</p>
            <p className="lead">{t("login.body")}</p>
          </div>
          <h1>{mode === "login" ? t("login.signin") : t("login.create")}</h1>
          <div className="field"><label htmlFor="em">{t("login.email")}</label>
            <input id="em" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
          <div className="field"><label htmlFor="pw">{t("login.password")}</label>
            <input id="pw" className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1} aria-describedby="pwh" />
            {mode === "register" && <span id="pwh" className="hint">{t("login.pwHint")}</span>}</div>
          {err && <div className="error-box" role="alert">{err}</div>}
          <button className="btn primary" disabled={busy} style={{ justifyContent: "center" }}>{busy ? t("common.wait") : mode === "login" ? t("login.signin") : t("login.createBtn")}</button>
          {mode === "login" && <p className="cta">{t("login.cta")}</p>}
          <button type="button" className="btn" style={{ justifyContent: "center" }}
            onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(null); }}>
            {mode === "login" ? t("login.toRegister") : t("login.toLogin")}
          </button>
          <div className="credit-mobile"><Credit /></div>
        </form>
      </section>
    </main>
  );
}
