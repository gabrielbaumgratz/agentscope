"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi, useRange } from "@/lib/hooks";
import { fmtPct } from "@/lib/format";
import type { EvalRule, EvalSummary, Project } from "@/lib/types";
import { Empty, ErrorBox, Panel, RangeTabs, Skeleton } from "@/components/ui";

const KINDS: { id: string; label: string; field?: { key: string; label: string; type: "text" | "number" } }[] = [
  { id: "contains", label: "Output contains", field: { key: "text", label: "Text", type: "text" } },
  { id: "not_contains", label: "Output does not contain", field: { key: "text", label: "Text", type: "text" } },
  { id: "regex", label: "Output matches regex", field: { key: "pattern", label: "Pattern", type: "text" } },
  { id: "json_valid", label: "Output is valid JSON" },
  { id: "min_length", label: "Minimum length", field: { key: "chars", label: "Characters", type: "number" } },
  { id: "max_length", label: "Maximum length", field: { key: "chars", label: "Characters", type: "number" } },
  { id: "max_latency_ms", label: "Latency under", field: { key: "ms", label: "Milliseconds", type: "number" } },
  { id: "max_cost_usd", label: "Cost under", field: { key: "usd", label: "USD per run", type: "number" } },
  { id: "no_errors", label: "No failing steps" },
  { id: "llm_judge", label: "LLM judge", field: { key: "criteria", label: "Criteria", type: "text" } },
];

export default function Evals() {
  const { projectId } = useParams<{ projectId: string }>();
  const { since, until } = useRange();
  const base = `/v1/projects/${projectId}`;
  const rules = useApi<EvalRule[]>(`${base}/evals/rules`);
  const summary = useApi<EvalSummary[]>(`${base}/evals/summary`, { since, until });
  const project = useApi<Project>(base);
  const canEdit = project.data?.role === "owner" || project.data?.role === "editor";
  const [name, setName] = useState("");
  const [kind, setKind] = useState("contains");
  const [val, setVal] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const def = KINDS.find((k) => k.id === kind)!;

  const refresh = () => { rules.reload(); summary.reload(); };
  async function add(e: React.FormEvent) {
    e.preventDefault(); setErr(null);
    const config = def.field ? { [def.field.key]: def.field.type === "number" ? Number(val) : val } : {};
    try { await api(`${base}/evals/rules`, { method: "POST", body: { name, kind, config } }); setName(""); setVal(""); refresh(); }
    catch (e2) { setErr((e2 as Error).message); }
  }
  async function toggle(r: EvalRule) {
    try { await api(`${base}/evals/rules/${r.id}`, { method: "PUT", body: { name: r.name, kind: r.kind, config: r.config, enabled: !r.enabled } }); refresh(); }
    catch (e) { setErr((e as Error).message); }
  }
  async function remove(r: EvalRule) {
    if (!confirm(`Delete rule “${r.name}” and its results?`)) return;
    try { await api(`${base}/evals/rules/${r.id}`, { method: "DELETE" }); refresh(); } catch (e) { setErr((e as Error).message); }
  }
  async function backfill() {
    setMsg(null);
    try { const r = await api<{ traces_evaluated: number; rules: number }>(`${base}/evals/run`, { method: "POST", body: { limit: 200 } }); setMsg(`Evaluated ${r.traces_evaluated} runs against ${r.rules} rules.`); refresh(); }
    catch (e) { setErr((e as Error).message); }
  }
  const stat = new Map(summary.data?.map((s) => [s.rule_id, s]));

  return (
    <>
      <div className="title-row"><div><h1>Evals</h1><p className="sub">Rules score every finished run automatically. Pass rates cover the selected window.</p></div>
        <div className="actions"><RangeTabs />{canEdit && <button className="btn small" onClick={backfill}>Re-run on latest 200 runs</button>}</div></div>
      {msg && <p className="muted" role="status">{msg}</p>}
      {err && <ErrorBox message={err} />}
      <div className="grid split">
        <Panel title="Rules" meta={rules.data ? `${rules.data.length}` : ""}>
          {rules.error ? <ErrorBox message={rules.error} retry={rules.reload} /> : !rules.data ? <Skeleton /> : rules.data.length === 0 ? <Empty>No rules yet. Add one to start scoring runs.</Empty> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Rule</th><th className="num">Runs</th><th className="num">Pass rate</th>{canEdit && <th className="num" />}</tr></thead>
              <tbody>{rules.data.map((r) => {
                const s = stat.get(r.id);
                return <tr key={r.id} style={r.enabled ? undefined : { opacity: 0.5 }}>
                  <td style={{ maxWidth: 260 }}><span className="name">{r.name}</span><div className="sub">{KINDS.find((k) => k.id === r.kind)?.label}{Object.values(r.config)[0] != null ? ` · ${String(Object.values(r.config)[0])}` : ""}</div></td>
                  <td className="num">{s ? s.runs : <span className="muted">–</span>}</td>
                  <td className={`num ${s && s.pass_rate != null && s.pass_rate < 0.8 ? "neg" : ""}`}>{s ? fmtPct(s.pass_rate) : <span className="muted">–</span>}</td>
                  {canEdit && <td className="num fit" style={{ whiteSpace: "nowrap" }}>
                    <button className="btn small" onClick={() => toggle(r)}>{r.enabled ? "Disable" : "Enable"}</button>{" "}
                    <button className="btn small danger" onClick={() => remove(r)}>Delete</button></td>}
                </tr>;
              })}</tbody></table></div>
          )}
        </Panel>
        {canEdit && (
          <Panel title="New rule">
            <form onSubmit={add} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="field"><label htmlFor="rn">Name</label><input id="rn" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder="Mentions the refund policy" /></div>
              <div className="field"><label htmlFor="rk">Check</label>
                <select id="rk" className="select" value={kind} onChange={(e) => { setKind(e.target.value); setVal(""); }}>{KINDS.map((k) => <option key={k.id} value={k.id}>{k.label}</option>)}</select></div>
              {def.field && <div className="field"><label htmlFor="rv">{def.field.label}</label>
                <input id="rv" className="input" type={def.field.type} step="any" value={val} onChange={(e) => setVal(e.target.value)} required /></div>}
              {kind === "llm_judge" && <p className="hint" style={{ margin: 0 }}>Uses the server&apos;s configured replay provider as the judge (threshold 0.7).</p>}
              <button className="btn primary" style={{ justifyContent: "center" }}>Add rule</button>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
