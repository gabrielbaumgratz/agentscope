"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { api, tokenStore } from "@/lib/api";
import { Mark, ThemeToggle } from "@/components/ui";

const SNIPPET = `import agentscope

agentscope.init(api_key="asc_…")

@agentscope.observe()
def support_agent(question): ...`;

export default function Login() {
  const router = useRouter();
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
      <ThemeToggle className="theme-corner" tip={false} />
      <section className="left">
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}><Mark size={30} /><strong style={{ fontSize: 16 }}>AgentScope</strong></div>
        <div>
          <p className="big">See what your agents actually did.</p>
          <p className="muted" style={{ fontSize: 15, maxWidth: 440, marginTop: 16 }}>
            Every step, tool call, token and cent of each run. Loops and failures flagged the moment they finish.
          </p>
          <pre className="codeblock snippet" aria-label="SDK example">{SNIPPET}</pre>
        </div>
        <span className="muted">Open source · self-hosted</span>
      </section>
      <section className="right">
        <form onSubmit={submit}>
          <h1>{mode === "login" ? "Sign in" : "Create your account"}</h1>
          <div className="field"><label htmlFor="em">Email</label>
            <input id="em" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus /></div>
          <div className="field"><label htmlFor="pw">Password</label>
            <input id="pw" className="input" type="password" autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password} onChange={(e) => setPassword(e.target.value)} required minLength={mode === "register" ? 8 : 1} aria-describedby="pwh" />
            {mode === "register" && <span id="pwh" className="hint">At least 8 characters.</span>}</div>
          {err && <div className="error-box" role="alert">{err}</div>}
          <button className="btn primary" disabled={busy} style={{ justifyContent: "center" }}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
          <button type="button" className="btn" style={{ justifyContent: "center", border: 0 }} onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(null); }}>
            {mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
