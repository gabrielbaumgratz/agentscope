"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { fmtCost, fmtInt, fmtMs, fmtPct, fmtTokens } from "@/lib/format";
import type { Compare, DiffMetric } from "@/lib/types";
import { Empty, ErrorBox, Panel, RangeTabs, Skeleton } from "@/components/ui";

const METRICS: { key: string; label: string; fmt: (v: number) => string }[] = [
  { key: "success_rate", label: "Success rate", fmt: (v) => fmtPct(v) },
  { key: "error_rate", label: "Error rate", fmt: (v) => fmtPct(v) },
  { key: "latency_p50", label: "Latency p50", fmt: fmtMs },
  { key: "latency_p95", label: "Latency p95", fmt: fmtMs },
  { key: "avg_cost_usd", label: "Cost per run", fmt: fmtCost },
  { key: "avg_tokens", label: "Tokens per run", fmt: (v) => fmtTokens(Math.round(v)) },
  { key: "avg_llm_calls", label: "LLM calls per run", fmt: (v) => v.toFixed(1) },
  { key: "avg_tool_calls", label: "Tool calls per run", fmt: (v) => v.toFixed(1) },
  { key: "issue_rate", label: "Runs with issues", fmt: (v) => fmtPct(v) },
  { key: "eval_pass_rate", label: "Eval pass rate", fmt: (v) => fmtPct(v) },
];

function Delta({ d, fmt }: { d: DiffMetric; fmt: (v: number) => string }) {
  if (d.delta == null || d.delta === 0) return <span className="muted">{d.delta === 0 ? "no change" : "–"}</span>;
  const sign = d.delta > 0 ? "+" : "−";
  const txt = d.delta_pct != null ? `${sign}${Math.abs(d.delta_pct).toFixed(Math.abs(d.delta_pct) < 10 ? 1 : 0)}%` : `${sign}${fmt(Math.abs(d.delta))}`;
  return <span className={d.better ? "pos" : "neg"}>{txt} <span className="muted">{d.better ? "better" : "worse"}</span></span>;
}

export default function ComparePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { since, until } = useRange();
  const [groupBy, setGroupBy] = useState<"prompt_version" | "model">("prompt_version");
  const [pa, setA] = useState("");
  const [pb, setB] = useState("");
  const base = `/v1/projects/${projectId}/compare`;
  const list = useApi<Compare>(base, { since, until, group_by: groupBy });
  const keys = list.data?.groups.map((g) => g.key) ?? [];

  const sorted = [...keys].sort();
  const a = sorted.includes(pa) ? pa : sorted[0] ?? "";
  const b = sorted.includes(pb) && pb !== a ? pb : sorted.find((k) => k !== a) ?? "";

  const diff = useApi<Compare>(a && b && a !== b ? base : null, { since, until, group_by: groupBy, a, b });
  const d = diff.data?.diff;
  const ga = list.data?.groups.find((g) => g.key === a);
  const gb = list.data?.groups.find((g) => g.key === b);

  return (
    <>
      <div className="title-row"><div><h1>Compare</h1>
        <p className="sub">Put two {groupBy === "model" ? "models" : "prompt versions"} side by side on the same window. Green means better, red worse.</p></div>
        <div className="actions"><RangeTabs /></div></div>
      <div style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginBottom: 24 }}>
        <div className="field"><label htmlFor="gb">Compare by</label>
          <select id="gb" className="select" value={groupBy} onChange={(e) => { setGroupBy(e.target.value as typeof groupBy); setA(""); setB(""); }}>
            <option value="prompt_version">Prompt version</option><option value="model">Model</option></select></div>
        <div className="field"><label htmlFor="ca">Baseline</label>
          <select id="ca" className="select" value={a} onChange={(e) => setA(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div className="field"><label htmlFor="cb">Candidate</label>
          <select id="cb" className="select" value={b} onChange={(e) => setB(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select></div>
      </div>

      {list.error ? <ErrorBox message={list.error} retry={list.reload} /> : !list.data ? <Skeleton rows={8} h={18} /> : keys.length < 2 ? (
        <Empty>Comparing needs at least two {groupBy === "model" ? "models" : "prompt versions"} with runs in this window. Set <code className="mono">prompt_version</code> in <code className="mono">agentscope.init()</code> to tag your runs.</Empty>
      ) : (
        <Panel title={`${a || "–"} → ${b || "–"}`} meta={ga && gb ? `${fmtInt(ga.traces)} vs ${fmtInt(gb.traces)} runs` : ""}>
          {diff.error ? <ErrorBox message={diff.error} /> : !d ? <Skeleton rows={6} /> : (
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>Metric</th><th className="num">{a}</th><th className="num">{b}</th><th className="num">Change</th></tr></thead>
              <tbody>{METRICS.map((m) => {
                const x = d.metrics[m.key];
                if (!x) return null;
                return <tr key={m.key}><td>{m.label}</td>
                  <td className="num">{x.a == null ? "–" : m.fmt(x.a)}</td><td className="num">{x.b == null ? "–" : m.fmt(x.b)}</td>
                  <td className="num"><Delta d={x} fmt={m.fmt} /></td></tr>;
              })}</tbody></table></div>
          )}
        </Panel>
      )}

      {list.data && keys.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <Panel title={`All ${groupBy === "model" ? "models" : "prompt versions"}`}>
            <div className="tbl-wrap"><table className="tbl">
              <thead><tr><th>{groupBy === "model" ? "Model" : "Version"}</th><th className="num">Runs</th><th className="num">Success</th><th className="num">p95</th><th className="num">Cost / run</th><th className="num tbl-hide-sm">Issues</th></tr></thead>
              <tbody>{list.data.groups.map((g) => (
                <tr key={g.key}><td className="name">{g.key}</td><td className="num">{fmtInt(g.traces)}</td><td className="num">{fmtPct(g.success_rate)}</td>
                  <td className="num">{fmtMs(g.latency_p95)}</td><td className="num">{fmtCost(g.avg_cost_usd)}</td><td className="num tbl-hide-sm">{fmtPct(g.issue_rate)}</td></tr>
              ))}</tbody></table></div>
          </Panel>
        </div>
      )}
    </>
  );
}
