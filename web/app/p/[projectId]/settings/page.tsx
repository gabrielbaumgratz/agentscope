"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api, API_BASE } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { fmtDateTime, relTime } from "@/lib/format";
import type { ApiKey, Member, Price, Project } from "@/lib/types";
import { Empty, ErrorBox, Panel, Skeleton } from "@/components/ui";

export default function Settings() {
  const { projectId } = useParams<{ projectId: string }>();
  const base = `/v1/projects/${projectId}`;
  const project = useApi<Project>(base);
  const isOwner = project.data?.role === "owner";
  const keys = useApi<ApiKey[]>(isOwner ? `${base}/api-keys` : null);
  const members = useApi<Member[]>(isOwner ? `${base}/members` : null);
  const prices = useApi<Price[]>(`${base}/prices`);
  const [kname, setKname] = useState("");
  const [scopes, setScopes] = useState<string[]>(["ingest"]);
  const [created, setCreated] = useState<string | null>(null);
  const [mail, setMail] = useState("");
  const [role, setRole] = useState("viewer");
  const [pm, setPm] = useState({ model: "", i: "", o: "" });
  const [err, setErr] = useState<string | null>(null);

  const run = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); } catch (e) { setErr((e as Error).message); } };
  const createKey = (e: React.FormEvent) => { e.preventDefault(); void run(async () => {
    const k = await api<{ key: string }>(`${base}/api-keys`, { method: "POST", body: { name: kname, scopes } });
    setCreated(k.key); setKname(""); keys.reload();
  }); };
  const toggleScope = (s: string) => setScopes((x) => x.includes(s) ? x.filter((y) => y !== s) : [...x, s]);
  const canPrice = project.data?.role === "owner" || project.data?.role === "editor";

  const snippet = `pip install ./sdk/python   # from the AgentScope repo

import agentscope
agentscope.init(api_key="${created ?? "asc_…"}", endpoint="${API_BASE}")

@agentscope.observe()
def my_agent(question): ...`;

  return (
    <>
      <div className="title-row"><div><h1>Settings</h1><p className="sub">{project.data ? `${project.data.name} · you are ${project.data.role}` : "Loading…"}</p></div></div>
      {err && <ErrorBox message={err} />}
      <div className="stack">
        <Panel title="Connect your agent">
          <pre className="codeblock mono" style={{ maxHeight: "none" }}>{snippet}</pre>
          <p className="hint" style={{ marginBottom: 0 }}>Any OpenTelemetry exporter works too: point OTLP/HTTP at <span className="mono">{API_BASE}/v1/otlp/traces</span> with an <span className="mono">Authorization: Bearer</span> key.</p>
        </Panel>

        {isOwner && (
          <Panel title="API keys" meta="shown once, stored hashed">
            {created && <div className="panel" style={{ background: "var(--raised)", marginBottom: 16 }} role="status">
              <div className="muted" style={{ marginBottom: 6 }}>Copy this key now. You will not see it again.</div>
              <code className="mono" style={{ overflowWrap: "anywhere" }}>{created}</code>{" "}
              <button className="btn small" style={{ marginLeft: 8 }} onClick={() => { void navigator.clipboard?.writeText(created); }}>Copy</button></div>}
            {keys.error ? <ErrorBox message={keys.error} retry={keys.reload} /> : !keys.data ? <Skeleton /> : keys.data.length === 0 ? <Empty>No keys yet. Create one to send traces.</Empty> : (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Name</th><th>Key</th><th>Scopes</th><th className="num">Last used</th><th className="num" /></tr></thead>
                <tbody>{keys.data.map((k) => (
                  <tr key={k.id} style={k.revoked_at ? { opacity: 0.45 } : undefined}>
                    <td className="name">{k.name}</td><td className="id">{k.prefix}…</td><td>{k.scopes.join(", ")}</td>
                    <td className="num muted">{k.last_used_at ? relTime(k.last_used_at) : "never"}</td>
                    <td className="num fit">{k.revoked_at ? <span className="muted">revoked {fmtDateTime(k.revoked_at).slice(0, 10)}</span>
                      : <button className="btn small danger" onClick={() => { if (confirm(`Revoke “${k.name}”? Apps using it stop sending data.`)) void run(async () => { await api(`${base}/api-keys/${k.id}`, { method: "DELETE" }); keys.reload(); }); }}>Revoke</button>}</td>
                  </tr>))}</tbody></table></div>
            )}
            <form onSubmit={createKey} style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="kn">New key name</label><input id="kn" className="input" value={kname} onChange={(e) => setKname(e.target.value)} required maxLength={120} placeholder="production" /></div>
              <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", gap: 14, height: 34, alignItems: "center" }}>
                <legend className="sr-only">Scopes</legend>
                {["ingest", "read", "admin"].map((s) => <label key={s} style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={scopes.includes(s)} onChange={() => toggleScope(s)} />{s}</label>)}
              </fieldset>
              <button className="btn primary" disabled={!scopes.length}>Create key</button>
            </form>
          </Panel>
        )}

        {isOwner && (
          <Panel title="Members">
            {members.data && <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Member</th><th>Role</th><th className="num" /></tr></thead>
              <tbody>{members.data.map((m) => (
                <tr key={m.user_id}><td><span className="name">{m.name || m.email}</span><div className="sub">{m.email}</div></td><td>{m.role}</td>
                  <td className="num fit"><button className="btn small danger" onClick={() => void run(async () => { await api(`${base}/members/${m.user_id}`, { method: "DELETE" }); members.reload(); })}>Remove</button></td></tr>))}</tbody></table></div>}
            <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`${base}/members`, { method: "POST", body: { email: mail, role } }); setMail(""); members.reload(); }); }}
              style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="me">Add by email</label><input id="me" type="email" className="input" value={mail} onChange={(e) => setMail(e.target.value)} required /></div>
              <div className="field"><label htmlFor="mr">Role</label><select id="mr" className="select" value={role} onChange={(e) => setRole(e.target.value)}><option>viewer</option><option>editor</option><option>owner</option></select></div>
              <button className="btn">Add member</button>
            </form>
            <p className="hint" style={{ marginBottom: 0 }}>The person needs an account first. Viewers read; editors manage issues, evals and replay; owners manage keys and members.</p>
          </Panel>
        )}

        <Panel title="Model prices" meta="USD per 1M tokens · used to compute cost">
          {!prices.data ? <Skeleton /> : (
            <div className="tbl-wrap" style={{ maxHeight: 280, overflow: "auto" }}><table className="tbl">
              <thead><tr><th>Model</th><th className="num">Input</th><th className="num">Output</th><th className="num">Source</th></tr></thead>
              <tbody>{prices.data.map((p) => <tr key={p.model}><td className="id">{p.model}</td><td className="num">{p.input_per_mtok.toFixed(2)}</td><td className="num">{p.output_per_mtok.toFixed(2)}</td><td className="num muted">{p.source}</td></tr>)}</tbody></table></div>
          )}
          {canPrice && (
            <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`${base}/prices`, { method: "PUT", body: { model: pm.model, input_per_mtok: Number(pm.i), output_per_mtok: Number(pm.o) } }); setPm({ model: "", i: "", o: "" }); prices.reload(); }); }}
              style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="pmm">Model</label><input id="pmm" className="input mono" value={pm.model} onChange={(e) => setPm({ ...pm, model: e.target.value })} required /></div>
              <div className="field"><label htmlFor="pmi">Input $/1M</label><input id="pmi" type="number" step="any" min="0" className="input" style={{ width: 110 }} value={pm.i} onChange={(e) => setPm({ ...pm, i: e.target.value })} required /></div>
              <div className="field"><label htmlFor="pmo">Output $/1M</label><input id="pmo" type="number" step="any" min="0" className="input" style={{ width: 110 }} value={pm.o} onChange={(e) => setPm({ ...pm, o: e.target.value })} required /></div>
              <button className="btn">Save price</button>
            </form>
          )}
        </Panel>
      </div>
    </>
  );
}
