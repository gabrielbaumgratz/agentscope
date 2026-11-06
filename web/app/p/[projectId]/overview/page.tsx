"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { fmtCost, fmtInt, fmtMs, fmtPct, fmtTokens, ISSUE_LABEL, relTime, short, signedPct } from "@/lib/format";
import type { Issue, Metrics, TracePage } from "@/lib/types";
import { Empty, ErrorBox, Kpi, Panel, RangeTabs, Sev, Skeleton, StatusLabel } from "@/components/ui";
import { LineChart } from "@/components/LineChart";

type MetricKey = "traces" | "error_rate" | "latency_p95" | "cost_usd";

export default function Overview() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { since, until, range } = useRange();
  const [metric, setMetric] = useState<MetricKey>("traces");
  const base = `/v1/projects/${projectId}`;
  const m = useApi<Metrics>(`${base}/metrics`, { since, until });
  const issues = useApi<Issue[]>(`${base}/issues`, { status: "open", limit: 6 });
  const recent = useApi<TracePage>(`${base}/traces`, { since, until, limit: 6 });

  const s = m.data?.summary, p = m.data?.previous;
  const points = useMemo(() => (m.data?.series ?? []).map((x) => ({
    t: x.t,
    v: metric === "error_rate" ? (x.traces ? x.errors / x.traces : null)
      : metric === "latency_p95" ? x.latency_p95
      : metric === "cost_usd" ? x.cost_usd : x.traces,
  })), [m.data, metric]);

  const finding = useMemo(() => {
    if (!s) return null;
    if (s.traces === 0) return "No runs in this window yet. Send a trace with the SDK to see data here.";
    const top = issues.data?.[0];
    const parts: string[] = [];
    if (s.errors) parts.push(`${s.errors} failed run${s.errors > 1 ? "s" : ""}`);
    if (s.traces_with_issues) parts.push(`${s.traces_with_issues} with detected issues`);
    return parts.length
      ? <>{parts.join(" and ")} in the last {range === "24h" ? "24 hours" : range === "7d" ? "7 days" : "30 days"}{top ? <>. Worst: <strong>{ISSUE_LABEL[top.type] ?? top.type}</strong> in {top.trace_name}.</> : "."}</>
      : "All runs healthy in this window.";
  }, [s, issues.data, range]);

  const chart = {
    traces: { label: "Runs", fmt: fmtInt, ax: fmtInt },
    error_rate: { label: "Error rate", fmt: (v: number) => fmtPct(v), ax: (v: number) => fmtPct(v, 0) },
    latency_p95: { label: "p95 latency", fmt: fmtMs, ax: (v: number) => fmtMs(v).replace(".00", "") },
    cost_usd: { label: "Cost", fmt: fmtCost, ax: fmtCost },
  }[metric];

  return (
    <>
      <div className="title-row">
        <div>
          <h1>Overview</h1>
          <p className="sub">{m.error ? "Could not load metrics." : finding ?? "Loading…"}</p>
        </div>
        <div className="actions"><RangeTabs /></div>
      </div>

      {m.error ? <ErrorBox message={m.error} retry={m.reload} /> : (
        <div className="stack">
          <div className="kpis" style={{ ["--n" as string]: 5 }}>
            <Kpi label="Runs" value={s ? fmtInt(s.traces) : "–"} delta={s && p ? (p.traces >= 5 ? `${signedPct(s.traces, p.traces)} vs prior period` : "no prior period to compare") : null}
              selected={metric === "traces"} onSelect={() => setMetric("traces")} />
            <Kpi label="Error rate" value={s ? fmtPct(s.error_rate) : "–"} delta={s ? `${s.errors} of ${fmtInt(s.traces)} failed` : null}
              deltaBad={!!s && !!p && p.traces >= 5 && s.error_rate > p.error_rate * 1.25 && s.errors > 2} selected={metric === "error_rate"} onSelect={() => setMetric("error_rate")} />
            <Kpi label="p95 latency" value={s?.latency_p95 != null ? fmtMs(s.latency_p95).split(" ")[0] : "–"} unit={s?.latency_p95 != null ? fmtMs(s.latency_p95).split(" ").slice(1).join(" ") : ""}
              delta={s ? `p50 ${fmtMs(s.latency_p50)}` : null} selected={metric === "latency_p95"} onSelect={() => setMetric("latency_p95")} />
            <Kpi label="Cost" value={s ? fmtCost(s.cost_usd) : "–"} delta={s ? `${fmtCost(s.avg_cost_usd)} per run · ${fmtTokens(s.input_tokens + s.output_tokens)} tokens` : null}
              selected={metric === "cost_usd"} onSelect={() => setMetric("cost_usd")} />
            <Kpi label="Open issues" value={s ? fmtInt(s.open_issues) : "–"} delta={s ? `${s.traces_with_issues} runs affected` : null} deltaBad={!!s?.open_issues} />
          </div>

          <div className="grid g-2-1">
            <Panel title={chart.label} meta={`per ${m.data && m.data.bucket_seconds >= 86400 ? "day" : "hour"}`}>
              {!m.data ? <Skeleton rows={5} h={22} /> : s!.traces === 0 ? <Empty>No runs in this window.</Empty>
                : <LineChart points={points} format={chart.fmt} axisFormat={chart.ax} bucketSeconds={m.data.bucket_seconds} label={chart.label} height={290} />}
            </Panel>
            <Panel title="Needs attention" link={{ href: `/p/${projectId}/issues`, label: "View all" }}>
              {issues.error ? <ErrorBox message={issues.error} retry={issues.reload} /> : !issues.data ? <Skeleton /> : issues.data.length === 0 ? <Empty>No open issues. Loops, repeated failures and anomalies show up here.</Empty> : (
                <div className="rows">
                  {issues.data.map((i) => (
                    <Link key={i.id} href={`/p/${projectId}/traces/${i.trace_id}`}>
                      <div className="grow"><div className="t">{ISSUE_LABEL[i.type] ?? i.type}</div><div className="s">{i.trace_name} · {i.message}</div></div>
                      <Sev severity={i.severity} />
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid g-1-1">
            <Panel title="Models" meta={m.data ? `${m.data.models.length} in use` : ""}>
              {!m.data ? <Skeleton /> : m.data.models.length === 0 ? <Empty>No LLM calls recorded.</Empty> : (
                <div className="tbl-wrap"><table className="tbl">
                  <thead><tr><th>Model</th><th className="num">Calls</th><th className="num tbl-hide-sm">Tokens</th><th className="num">Cost</th><th className="num">Avg latency</th><th className="num">Errors</th></tr></thead>
                  <tbody>{m.data.models.map((x) => (
                    <tr key={x.model}><td style={{ maxWidth: 160 }}><span className="name">{x.model}</span></td><td className="num">{fmtInt(x.calls)}</td>
                      <td className="num tbl-hide-sm">{fmtTokens(x.input_tokens + x.output_tokens)}</td><td className="num">{fmtCost(x.cost_usd)}</td>
                      <td className="num">{fmtMs(x.avg_latency_ms)}</td><td className="num">{fmtPct(x.error_rate)}</td></tr>
                  ))}</tbody></table></div>
              )}
            </Panel>
            <Panel title="Tools" meta={m.data ? `top ${m.data.tools.length} by calls` : ""}>
              {!m.data ? <Skeleton /> : m.data.tools.length === 0 ? <Empty>No tool calls recorded.</Empty> : (
                <div className="tbl-wrap"><table className="tbl">
                  <thead><tr><th>Tool</th><th className="num">Calls</th><th className="num">Avg latency</th><th className="num">Error rate</th></tr></thead>
                  <tbody>{m.data.tools.slice(0, 6).map((x) => (
                    <tr key={x.tool}><td className="id" style={{ maxWidth: 160 }}>{x.tool}</td><td className="num">{fmtInt(x.calls)}</td>
                      <td className="num">{fmtMs(x.avg_latency_ms)}</td>
                      <td className={`num ${x.error_rate > 0.1 ? "neg" : ""}`}>{fmtPct(x.error_rate)}</td></tr>
                  ))}</tbody></table></div>
              )}
            </Panel>
          </div>

          <Panel title="Recent runs" link={{ href: `/p/${projectId}/traces`, label: "View all" }}>
            {recent.error ? <ErrorBox message={recent.error} retry={recent.reload} /> : !recent.data ? <Skeleton /> : recent.data.items.length === 0 ? <Empty>No runs yet.</Empty> : (
              <div className="tbl-wrap"><table className="tbl">
                <thead><tr><th>Run</th><th className="fit">Status</th><th className="tbl-hide-sm">Prompt</th><th className="num">Duration</th><th className="num tbl-hide-sm">Cost</th><th className="num">Started</th></tr></thead>
                <tbody>{recent.data.items.map((t) => (
                  <tr key={t.trace_id} className="link" onClick={() => router.push(`/p/${projectId}/traces/${t.trace_id}`)}>
                    <td style={{ maxWidth: 260 }}><Link className="name" href={`/p/${projectId}/traces/${t.trace_id}`}>{t.name}</Link> <span className="mono muted" style={{ fontSize: 12 }}>{short(t.trace_id)}</span></td>
                    <td className="fit"><StatusLabel status={t.status} /></td>
                    <td className="tbl-hide-sm">{t.prompt_version ?? <span className="muted">–</span>}</td>
                    <td className="num">{fmtMs(t.duration_ms)}</td><td className="num tbl-hide-sm">{fmtCost(t.cost_usd)}</td>
                    <td className="num muted">{relTime(t.started_at)}</td>
                  </tr>
                ))}</tbody></table></div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
