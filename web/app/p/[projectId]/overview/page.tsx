"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtCost, fmtInt, fmtMs, fmtPct, fmtTokens, relTime, short, signedPct } from "@/lib/format";
import { issueLabel, issueMessage } from "@/lib/issues";
import type { Issue, Metrics, Project, TracePage } from "@/lib/types";
import { Empty, ErrorBox, Kpi, Panel, RangeTabs, Sev, Skeleton, StatusLabel } from "@/components/ui";
import { LineChart } from "@/components/LineChart";
import { GettingStarted } from "@/components/GettingStarted";

type MetricKey = "traces" | "error_rate" | "latency_p95" | "cost_usd";

export default function Overview() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { t, tn } = useT();
  usePageTitle(t("nav.overview"));
  const { since, until, range } = useRange();
  const [metric, setMetric] = useState<MetricKey>("traces");
  const base = `/v1/projects/${projectId}`;
  const m = useApi<Metrics>(`${base}/metrics`, { since, until });
  const issues = useApi<Issue[]>(`${base}/issues`, { status: "open", limit: 6 });
  const recent = useApi<TracePage>(`${base}/traces`, { since, until, limit: 6 });
  const ever = useApi<TracePage>(`${base}/traces`, { limit: 1 });
  const project = useApi<Project>(base);
  const [dismissed, setDismissed] = useState(false);
  const [arrived, setArrived] = useState(false);

  const s = m.data?.summary, p = m.data?.previous;
  const showStart = ever.data?.total === 0 && !dismissed; // stays through the success moment
  const neverUsed = showStart && !arrived;
  const points = useMemo(() => (m.data?.series ?? []).map((x) => ({
    t: x.t,
    v: metric === "error_rate" ? (x.traces ? x.errors / x.traces : null)
      : metric === "latency_p95" ? x.latency_p95
      : metric === "cost_usd" ? x.cost_usd : x.traces,
  })), [m.data, metric]);

  const rangeWord = t(`range.long.${range}` as Key);
  const finding = useMemo(() => {
    if (!s) return null;
    if (neverUsed) return t("overview.sub.never");
    if (s.traces === 0) return t("overview.sub.empty");
    const top = issues.data?.[0];
    const parts: string[] = [];
    if (s.errors) parts.push(tn("overview.failed", s.errors));
    if (s.traces_with_issues) parts.push(tn("overview.withIssues", s.traces_with_issues));
    if (!parts.length) return t("overview.sub.healthy");
    return <>{parts.join(` ${t("common.and")} `)} {t("overview.inLast", { range: rangeWord })}{top ? <>. {t("overview.worst")}: <strong>{issueLabel(t, top.type)}</strong> {t("overview.in")} {top.trace_name}.</> : "."}</>;
  }, [s, issues.data, rangeWord, neverUsed, t, tn]);

  // models that were called but have no price: their cost is shown as $0 until one is set
  const unpriced = (m.data?.models ?? []).filter((x) => x.cost_usd === 0 && x.input_tokens + x.output_tokens > 0).map((x) => x.model);

  const chart = {
    traces: { label: t("kpi.runs"), fmt: fmtInt, ax: fmtInt },
    error_rate: { label: t("kpi.errorRate"), fmt: (v: number) => fmtPct(v), ax: (v: number) => fmtPct(v, 0) },
    latency_p95: { label: t("kpi.p95"), fmt: fmtMs, ax: (v: number) => fmtMs(v).replace(/[.,]00/, "") },
    cost_usd: { label: t("kpi.cost"), fmt: fmtCost, ax: fmtCost },
  }[metric];
  const lat = s?.latency_p95 != null ? fmtMs(s.latency_p95).split(" ") : null;

  return (
    <>
      <div className="title-row">
        <div>
          <h1>{t("nav.overview")}</h1>
          <p className="sub">{m.error ? t("overview.loadError") : finding ?? t("common.loading")}</p>
        </div>
        <div className="actions"><RangeTabs /></div>
      </div>

      {m.error ? <ErrorBox message={m.error} retry={m.reload} /> : (
        <div className="stack">
          {showStart && (
            <GettingStarted projectId={projectId} canCreateKey={project.data?.role === "owner"}
              onFirstRun={() => { setArrived(true); m.reload(); issues.reload(); recent.reload(); }} onDismiss={() => setDismissed(true)} />
          )}

          <div className="kpis" style={{ ["--n" as string]: 5 }} data-tour="kpis">
            <Kpi label={t("kpi.runs")} value={s ? fmtInt(s.traces) : "–"}
              delta={s && p ? (p.traces >= 5 ? t("kpi.vsPrior", { pct: signedPct(s.traces, p.traces) ?? "" }) : t("kpi.noPrior")) : null}
              selected={metric === "traces"} onSelect={() => setMetric("traces")} />
            <Kpi label={t("kpi.errorRate")} value={s ? fmtPct(s.error_rate) : "–"} delta={s ? t("kpi.failedOf", { e: s.errors, n: fmtInt(s.traces) }) : null}
              deltaBad={!!s && !!p && p.traces >= 5 && s.error_rate > p.error_rate * 1.25 && s.errors > 2} selected={metric === "error_rate"} onSelect={() => setMetric("error_rate")} />
            <Kpi label={t("kpi.p95")} value={lat ? lat[0] : "–"} unit={lat ? lat.slice(1).join(" ") : ""}
              delta={s ? `p50 ${fmtMs(s.latency_p50)}` : null} selected={metric === "latency_p95"} onSelect={() => setMetric("latency_p95")} />
            <Kpi label={t("kpi.cost")} value={s ? fmtCost(s.cost_usd) : "–"} delta={s ? t("kpi.perRun", { cost: fmtCost(s.avg_cost_usd), tokens: fmtTokens(s.input_tokens + s.output_tokens) }) : null}
              selected={metric === "cost_usd"} onSelect={() => setMetric("cost_usd")} />
            <Kpi label={t("kpi.openIssues")} value={s ? fmtInt(s.open_issues) : "–"} delta={s ? t("kpi.runsAffected", { n: s.traces_with_issues }) : null} deltaBad={!!s?.open_issues} />
          </div>

          {unpriced.length > 0 && (
            <p className="notice" role="status" style={{ margin: 0 }}>
              {t("overview.unpriced", { models: unpriced.join(", ") })}{" "}
              <Link href={`/p/${projectId}/settings`} style={{ textDecoration: "underline" }}>{t("set.goPrices")}</Link>
            </p>
          )}

          <div className="grid g-2-1">
            <Panel title={chart.label} meta={m.data && m.data.bucket_seconds >= 86400 ? t("chart.perDay") : t("chart.perHour")} tour="chart">
              {!m.data ? <Skeleton rows={5} h={22} /> : s!.traces === 0 ? <Empty>{t("overview.chartEmpty")}</Empty>
                : <LineChart points={points} format={chart.fmt} axisFormat={chart.ax} bucketSeconds={m.data.bucket_seconds} label={chart.label} height={290} integer={metric === "traces"} />}
            </Panel>
            <Panel title={t("overview.attention")} link={{ href: `/p/${projectId}/issues`, label: t("common.viewAll") }} tour="attention">
              {issues.error ? <ErrorBox message={issues.error} retry={issues.reload} /> : !issues.data ? <Skeleton /> : issues.data.length === 0 ? <Empty>{t("overview.attentionEmpty")}</Empty> : (
                <div className="rows">
                  {issues.data.map((i) => (
                    <Link key={i.id} href={`/p/${projectId}/traces/${i.trace_id}`}>
                      <div className="grow"><div className="t">{issueLabel(t, i.type)}</div><div className="s">{i.trace_name} · {issueMessage(t, i)}</div></div>
                      <Sev severity={i.severity} />
                    </Link>
                  ))}
                </div>
              )}
            </Panel>
          </div>

          <div className="grid g-1-1">
            <Panel title={t("overview.models")} meta={m.data ? t("overview.inUse", { n: m.data.models.length }) : ""} tour="models">
              {!m.data ? <Skeleton /> : m.data.models.length === 0 ? <Empty>{t("overview.modelsEmpty")}</Empty> : (
                <div className="tbl-wrap" tabIndex={0}><table className="tbl">
                  <thead><tr><th>{t("col.model")}</th><th className="num">{t("col.calls")}</th><th className="num tbl-hide-sm">{t("col.tokens")}</th><th className="num">{t("col.cost")}</th><th className="num">{t("col.avgLatency")}</th><th className="num">{t("col.errors")}</th></tr></thead>
                  <tbody>{m.data.models.map((x) => (
                    <tr key={x.model}><td style={{ maxWidth: 160 }}><span className="name">{x.model}</span></td><td className="num">{fmtInt(x.calls)}</td>
                      <td className="num tbl-hide-sm">{fmtTokens(x.input_tokens + x.output_tokens)}</td><td className="num">{fmtCost(x.cost_usd)}</td>
                      <td className="num">{fmtMs(x.avg_latency_ms)}</td><td className="num">{fmtPct(x.error_rate)}</td></tr>
                  ))}</tbody></table></div>
              )}
            </Panel>
            <Panel title={t("overview.tools")} meta={m.data ? t("overview.topByCalls", { n: Math.min(6, m.data.tools.length) }) : ""}>
              {!m.data ? <Skeleton /> : m.data.tools.length === 0 ? <Empty>{t("overview.toolsEmpty")}</Empty> : (
                <div className="tbl-wrap" tabIndex={0}><table className="tbl">
                  <thead><tr><th>{t("col.tool")}</th><th className="num">{t("col.calls")}</th><th className="num">{t("col.avgLatency")}</th><th className="num">{t("col.errorRate")}</th></tr></thead>
                  <tbody>{m.data.tools.slice(0, 6).map((x) => (
                    <tr key={x.tool}><td className="id" style={{ maxWidth: 160 }}>{x.tool}</td><td className="num">{fmtInt(x.calls)}</td>
                      <td className="num">{fmtMs(x.avg_latency_ms)}</td>
                      <td className={`num ${x.error_rate > 0.1 ? "neg" : ""}`}>{fmtPct(x.error_rate)}</td></tr>
                  ))}</tbody></table></div>
              )}
            </Panel>
          </div>

          <Panel title={t("overview.recent")} link={{ href: `/p/${projectId}/traces`, label: t("common.viewAll") }} tour="recent">
            {recent.error ? <ErrorBox message={recent.error} retry={recent.reload} /> : !recent.data ? <Skeleton /> : recent.data.items.length === 0 ? <Empty>{t("overview.recentEmpty")}</Empty> : (
              <div className="tbl-wrap" tabIndex={0}><table className="tbl">
                <thead><tr><th>{t("col.run")}</th><th className="fit">{t("col.status")}</th><th className="tbl-hide-sm">{t("col.prompt")}</th><th className="num">{t("col.duration")}</th><th className="num tbl-hide-sm">{t("col.cost")}</th><th className="num">{t("col.started")}</th></tr></thead>
                <tbody>{recent.data.items.map((r) => (
                  <tr key={r.trace_id} className="link" onClick={() => router.push(`/p/${projectId}/traces/${r.trace_id}`)}>
                    <td style={{ maxWidth: 260 }}><Link className="name" href={`/p/${projectId}/traces/${r.trace_id}`}>{r.name}</Link> <span className="mono muted" style={{ fontSize: 12 }}>{short(r.trace_id)}</span></td>
                    <td className="fit"><StatusLabel status={r.status} /></td>
                    <td className="tbl-hide-sm">{r.prompt_version ?? <span className="muted">–</span>}</td>
                    <td className="num">{fmtMs(r.duration_ms)}</td><td className="num tbl-hide-sm">{fmtCost(r.cost_usd)}</td>
                    <td className="num muted">{relTime(r.started_at)}</td>
                  </tr>
                ))}</tbody></table></div>
            )}
          </Panel>
        </div>
      )}
    </>
  );
}
