"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi, useRange } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtPct } from "@/lib/format";
import type { EvalRule, EvalSummary, Project } from "@/lib/types";
import { Empty, ErrorBox, Panel, RangeTabs, Skeleton } from "@/components/ui";

const KINDS: { id: string; field?: { key: string; label: Key; type: "text" | "number" } }[] = [
  { id: "contains", field: { key: "text", label: "eval.f.text", type: "text" } },
  { id: "not_contains", field: { key: "text", label: "eval.f.text", type: "text" } },
  { id: "regex", field: { key: "pattern", label: "eval.f.pattern", type: "text" } },
  { id: "json_valid" },
  { id: "min_length", field: { key: "chars", label: "eval.f.chars", type: "number" } },
  { id: "max_length", field: { key: "chars", label: "eval.f.chars", type: "number" } },
  { id: "max_latency_ms", field: { key: "ms", label: "eval.f.ms", type: "number" } },
  { id: "max_cost_usd", field: { key: "usd", label: "eval.f.usd", type: "number" } },
  { id: "no_errors" },
  { id: "llm_judge", field: { key: "criteria", label: "eval.f.criteria", type: "text" } },
];

export default function Evals() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useT();
  usePageTitle(t("nav.evals"));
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
  const kindLabel = (id: string) => t(`eval.kind.${id}` as Key);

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
    if (!confirm(t("eval.confirmDelete", { name: r.name }))) return;
    try { await api(`${base}/evals/rules/${r.id}`, { method: "DELETE" }); refresh(); } catch (e) { setErr((e as Error).message); }
  }
  async function backfill() {
    setMsg(null);
    try { const r = await api<{ traces_evaluated: number; rules: number }>(`${base}/evals/run`, { method: "POST", body: { limit: 200 } }); setMsg(t("eval.evaluated", { n: r.traces_evaluated, r: r.rules })); refresh(); }
    catch (e) { setErr((e as Error).message); }
  }
  const stat = new Map(summary.data?.map((s) => [s.rule_id, s]));

  return (
    <>
      <div className="title-row"><div><h1>{t("nav.evals")}</h1><p className="sub">{t("eval.sub")}</p></div>
        <div className="actions"><RangeTabs />{canEdit && <button className="btn small" onClick={backfill}>{t("eval.rerun")}</button>}</div></div>
      {msg && <p className="muted" role="status">{msg}</p>}
      {err && <ErrorBox message={err} />}
      <div className="grid split">
        <Panel title={t("eval.rules")} meta={rules.data ? `${rules.data.length}` : ""}>
          {rules.error ? <ErrorBox message={rules.error} retry={rules.reload} /> : !rules.data ? <Skeleton /> : rules.data.length === 0 ? <Empty>{t("eval.none")}</Empty> : (
            <div className="tbl-wrap" tabIndex={0}><table className="tbl">
              <thead><tr><th>{t("eval.rule")}</th><th className="num">{t("eval.runs")}</th><th className="num">{t("eval.passRate")}</th>{canEdit && <th className="num"><span className="sr-only">{t("common.actions")}</span></th>}</tr></thead>
              <tbody>{rules.data.map((r) => {
                const s = stat.get(r.id);
                return <tr key={r.id} style={r.enabled ? undefined : { opacity: 0.5 }}>
                  <td style={{ maxWidth: 260 }}><span className="name">{r.name}</span><div className="sub">{kindLabel(r.kind)}{Object.values(r.config)[0] != null ? ` · ${String(Object.values(r.config)[0])}` : ""}</div></td>
                  <td className="num">{s ? s.runs : <span className="muted">–</span>}</td>
                  <td className={`num ${s && s.pass_rate != null && s.pass_rate < 0.8 ? "neg" : ""}`}>{s ? fmtPct(s.pass_rate) : <span className="muted">–</span>}</td>
                  {canEdit && <td className="num fit" style={{ whiteSpace: "nowrap" }}>
                    <button className="btn small" onClick={() => toggle(r)}>{r.enabled ? t("eval.disable") : t("eval.enable")}</button>{" "}
                    <button className="btn small danger" onClick={() => remove(r)}>{t("common.delete")}</button></td>}
                </tr>;
              })}</tbody></table></div>
          )}
        </Panel>
        {canEdit && (
          <Panel title={t("eval.new")}>
            <form onSubmit={add} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div className="field"><label htmlFor="rn">{t("eval.name")}</label><input id="rn" className="input" value={name} onChange={(e) => setName(e.target.value)} required maxLength={120} placeholder={t("eval.namePh")} /></div>
              <div className="field"><label htmlFor="rk">{t("eval.check")}</label>
                <select id="rk" className="select" value={kind} onChange={(e) => { setKind(e.target.value); setVal(""); }}>{KINDS.map((k) => <option key={k.id} value={k.id}>{kindLabel(k.id)}</option>)}</select></div>
              {def.field && <div className="field"><label htmlFor="rv">{t(def.field.label)}</label>
                <input id="rv" className="input" type={def.field.type} step="any" value={val} onChange={(e) => setVal(e.target.value)} required /></div>}
              {kind === "llm_judge" && <p className="hint" style={{ margin: 0 }}>{t("eval.judgeHint")}</p>}
              <button className="btn primary" style={{ justifyContent: "center" }}>{t("eval.add")}</button>
            </form>
          </Panel>
        )}
      </div>
    </>
  );
}
