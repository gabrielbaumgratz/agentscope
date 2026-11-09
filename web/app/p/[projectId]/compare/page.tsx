"use client";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtCost, fmtInt, fmtMs, fmtPct, fmtTokens } from "@/lib/format";
import type { Compare, DiffMetric } from "@/lib/types";
import { Empty, ErrorBox, Panel, RangeTabs, Skeleton } from "@/components/ui";

const METRICS: { key: string; fmt: (v: number) => string }[] = [
  { key: "success_rate", fmt: (v) => fmtPct(v) },
  { key: "error_rate", fmt: (v) => fmtPct(v) },
  { key: "latency_p50", fmt: fmtMs },
  { key: "latency_p95", fmt: fmtMs },
  { key: "avg_cost_usd", fmt: fmtCost },
  { key: "avg_tokens", fmt: (v) => fmtTokens(Math.round(v)) },
  { key: "avg_llm_calls", fmt: (v) => v.toFixed(1) },
  { key: "avg_tool_calls", fmt: (v) => v.toFixed(1) },
  { key: "issue_rate", fmt: (v) => fmtPct(v) },
  { key: "eval_pass_rate", fmt: (v) => fmtPct(v) },
];

function Delta({ d, fmt }: { d: DiffMetric; fmt: (v: number) => string }) {
  const { t } = useT();
  usePageTitle(t("nav.compare"));
  if (d.delta == null || d.delta === 0) return <span className="muted">{d.delta === 0 ? t("cmp.noChange") : "–"}</span>;
  const sign = d.delta > 0 ? "+" : "−";
  const txt = d.delta_pct != null ? `${sign}${Math.abs(d.delta_pct).toFixed(Math.abs(d.delta_pct) < 10 ? 1 : 0)}%` : `${sign}${fmt(Math.abs(d.delta))}`;
  return <span className={d.better ? "pos" : "neg"}>{txt} <span className="muted">{d.better ? t("cmp.better") : t("cmp.worse")}</span></span>;
}

export default function ComparePage() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t } = useT();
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
  const noun = groupBy === "model" ? t("cmp.models") : t("cmp.versions");

  return (
    <>
      <div className="title-row"><div><h1>{t("nav.compare")}</h1>
        <p className="sub">{t("cmp.sub", { what: noun })}</p></div>
        <div className="actions"><RangeTabs /></div></div>
      <div style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginBottom: 24 }}>
        <div className="field"><label htmlFor="gb">{t("cmp.by")}</label>
          <select id="gb" className="select" value={groupBy} onChange={(e) => { setGroupBy(e.target.value as typeof groupBy); setA(""); setB(""); }}>
            <option value="prompt_version">{t("cmp.byVersion")}</option><option value="model">{t("cmp.byModel")}</option></select></div>
        <div className="field"><label htmlFor="ca">{t("cmp.baseline")}</label>
          <select id="ca" className="select" value={a} onChange={(e) => setA(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select></div>
        <div className="field"><label htmlFor="cb">{t("cmp.candidate")}</label>
          <select id="cb" className="select" value={b} onChange={(e) => setB(e.target.value)}>{keys.map((k) => <option key={k}>{k}</option>)}</select></div>
      </div>

      {list.error ? <ErrorBox message={list.error} retry={list.reload} /> : !list.data ? <Skeleton rows={8} h={18} /> : keys.length < 2 ? (
        <Empty>{t("cmp.empty", { what: noun })}</Empty>
      ) : (
        <Panel title={`${a || "–"} → ${b || "–"}`} meta={ga && gb ? t("cmp.runsVs", { a: fmtInt(ga.traces), b: fmtInt(gb.traces) }) : ""}>
          {diff.error ? <ErrorBox message={diff.error} /> : !d ? <Skeleton rows={6} /> : (
            <div className="tbl-wrap" tabIndex={0}><table className="tbl">
              <thead><tr><th>{t("cmp.metric")}</th><th className="num">{a}</th><th className="num">{b}</th><th className="num">{t("cmp.change")}</th></tr></thead>
              <tbody>{METRICS.map((m) => {
                const x = d.metrics[m.key];
                if (!x) return null;
                return <tr key={m.key}><td>{t(`cmp.m.${m.key}` as Key)}</td>
                  <td className="num">{x.a == null ? "–" : m.fmt(x.a)}</td><td className="num">{x.b == null ? "–" : m.fmt(x.b)}</td>
                  <td className="num"><Delta d={x} fmt={m.fmt} /></td></tr>;
              })}</tbody></table></div>
          )}
        </Panel>
      )}

      {list.data && keys.length > 0 && (
        <div style={{ marginTop: 24 }}>
          <Panel title={t("cmp.all", { what: noun })}>
            <div className="tbl-wrap" tabIndex={0}><table className="tbl">
              <thead><tr><th>{groupBy === "model" ? t("col.model") : t("cmp.version")}</th><th className="num">{t("cmp.runs")}</th><th className="num">{t("cmp.success")}</th><th className="num">p95</th><th className="num">{t("cmp.costRun")}</th><th className="num tbl-hide-sm">{t("col.issues")}</th></tr></thead>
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
