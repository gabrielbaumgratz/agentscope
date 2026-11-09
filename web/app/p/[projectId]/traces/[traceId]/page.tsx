"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtCost, fmtDateTime, fmtInt, fmtMs, fmtTokens } from "@/lib/format";
import { issueLabel, issueMessage } from "@/lib/issues";
import type { Project, TraceDetail } from "@/lib/types";
import { CopyId, Empty, ErrorBox, Kpi, Panel, Sev, Skeleton, StatusLabel } from "@/components/ui";
import { Waterfall } from "@/components/Waterfall";
import { Inspector } from "@/components/Inspector";

export default function TracePage() {
  const { projectId, traceId } = useParams<{ projectId: string; traceId: string }>();
  const router = useRouter();
  const { t, tn } = useT();
  const res = useApi<TraceDetail>(`/v1/projects/${projectId}/traces/${traceId}`);
  const project = useApi<Project>(`/v1/projects/${projectId}`);
  const [picked, setSel] = useState<string | null>(null);
  const [onlyFlagged, setOnlyFlagged] = useState<string | null>(null);
  const tr = res.data;
  usePageTitle(tr ? tr.name : t("trace.run"));
  const canEdit = project.data?.role === "owner" || project.data?.role === "editor";

  const sel = picked ?? tr?.spans.find((s) => s.kind === "llm")?.span_id ?? tr?.spans[0]?.span_id ?? null;

  // span id -> what is wrong with it (shown as a marker on the timeline)
  const flagged = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of tr?.issues ?? []) if (i.status === "open") for (const id of i.span_ids) m.set(id, issueLabel(t, i.type));
    return m;
  }, [tr, t]);
  const shown = useMemo(() => {
    if (!tr) return [];
    const issue = tr.issues.find((i) => String(i.id) === onlyFlagged);
    return issue ? tr.spans.filter((s) => issue.span_ids.includes(s.span_id) || !s.parent_span_id) : tr.spans;
  }, [tr, onlyFlagged]);
  const span = tr?.spans.find((s) => s.span_id === sel) ?? null;

  async function rate(score: number) {
    await api(`/v1/projects/${projectId}/traces/${traceId}/feedback`, { method: "POST", body: { score } });
    res.reload();
  }
  async function remove() {
    if (!confirm(t("trace.confirmDelete"))) return;
    await api(`/v1/projects/${projectId}/traces/${traceId}`, { method: "DELETE" });
    router.push(`/p/${projectId}/traces`);
  }

  if (res.error) return <><div className="title-row"><h1>{t("trace.run")}</h1></div><ErrorBox message={res.error} retry={res.reload} /></>;
  if (!tr) return <><div className="title-row"><h1>{t("trace.run")}</h1></div><Skeleton rows={8} h={20} /></>;

  const open = tr.issues.filter((i) => i.status === "open");
  const human = tr.evals.find((e) => e.source === "human");
  const json = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v, null, 2) ?? "–");
  return (
    <>
      <div className="title-row">
        <div>
          <div className="muted" style={{ marginBottom: 6 }}><Link href={`/p/${projectId}/traces`}>{t("nav.traces")}</Link> / <CopyId id={tr.trace_id} /></div>
          <h1 style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>{tr.name} <span style={{ fontSize: 14, fontWeight: 400 }}><StatusLabel status={tr.status} /></span></h1>
          <p className="sub">
            {open.length ? <><strong>{tn("trace.issuesDetected", open.length)}</strong> {open.map((i) => issueLabel(t, i.type)).join(", ")}.</>
              : tr.status === "error" ? t("trace.failed") : t("trace.noIssues")}
            {" "}{t("trace.started", { when: fmtDateTime(tr.started_at) })}{tr.prompt_version ? ` · ${t("trace.prompt", { v: tr.prompt_version })}` : ""}{tr.environment ? ` · ${tr.environment}` : ""}
          </p>
        </div>
        {canEdit && <div className="actions"><button className="btn small danger" onClick={remove}>{t("trace.delete")}</button></div>}
      </div>

      <div className="stack">
        <div className="kpis" style={{ ["--n" as string]: 6 }}>
          <Kpi label={t("col.duration")} value={fmtMs(tr.duration_ms)} />
          <Kpi label={t("col.cost")} value={fmtCost(tr.cost_usd)} />
          <Kpi label={t("col.tokens")} value={fmtTokens(tr.input_tokens + tr.output_tokens)} delta={t("trace.inOut", { i: fmtTokens(tr.input_tokens), o: fmtTokens(tr.output_tokens) })} />
          <Kpi label={t("trace.llmCalls")} value={fmtInt(tr.llm_calls)} />
          <Kpi label={t("trace.toolCalls")} value={fmtInt(tr.tool_calls)} />
          <Kpi label={t("trace.failedSteps")} value={fmtInt(tr.error_count)} deltaBad={tr.error_count > 0} delta={tr.error_count ? t("trace.seeTimeline") : null} />
        </div>

        {open.length > 0 && (
          <Panel title={t("trace.detected")} meta={t("trace.selectToIsolate")}>
            <div className="rows">
              {open.map((i) => (
                <button key={i.id} onClick={() => setOnlyFlagged(onlyFlagged === String(i.id) ? null : String(i.id))} aria-pressed={onlyFlagged === String(i.id)}
                  style={{ background: "none", border: 0, textAlign: "left", width: "100%", borderTop: "1px solid var(--rule)", cursor: "pointer" }}>
                  <Sev severity={i.severity} />
                  <div className="grow"><div className="t">{issueLabel(t, i.type)}</div><div className="s">{issueMessage(t, i)}</div></div>
                  <span className="muted">{i.span_ids.length ? tn("trace.steps", i.span_ids.length) : ""}</span>
                </button>
              ))}
            </div>
          </Panel>
        )}

        <div className="grid split">
          <Panel title={t("trace.timeline")} meta={`${tn("trace.stepsTotal", tr.span_count)}${onlyFlagged ? ` · ${t("trace.filtered")}` : ""}`}>
            {tr.spans.length === 0 ? <Empty>{t("trace.noSteps")}</Empty>
              : <Waterfall spans={shown} selected={sel} onSelect={setSel} flagged={flagged} />}
            <p className="hint" style={{ marginBottom: 0 }}>{t("trace.legend")}</p>
          </Panel>
          <Panel>{span ? <Inspector key={span.span_id} span={span} projectId={projectId} traceId={traceId} canEdit={canEdit} /> : <Empty>{t("trace.selectStep")}</Empty>}</Panel>
        </div>

        <div className="grid g-1-1">
          <Panel title={t("trace.evals")} meta={tr.evals.length ? t("trace.passedOf", { p: tr.evals.filter((e) => e.passed).length, n: tr.evals.length }) : ""}>
            {tr.evals.length === 0 ? <Empty>{t("trace.noEvals")}</Empty> : (
              <div className="rows">{tr.evals.map((e) => (
                <div key={e.id}><div className="grow"><div className="t">{e.rule_name ?? (e.source === "human" ? t("trace.humanRating") : t("trace.rule"))}</div><div className="s">{e.detail || "–"}</div></div>
                  <span className={`pill ${e.passed ? "pos" : "neg"}`}>{e.passed ? t("trace.pass") : t("trace.fail")}</span></div>
              ))}</div>
            )}
          </Panel>
          <Panel title={t("trace.io")}>
            <div className="sect-title" style={{ marginTop: 0 }}>{t("trace.input")}</div>
            <pre className="codeblock mono">{json(tr.input)}</pre>
            <div className="sect-title">{t("trace.output")}</div>
            <pre className="codeblock mono">{json(tr.output)}</pre>
            {canEdit && (
              <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
                <span className="muted">{t("trace.wasGood")}</span>
                <button className="btn small" aria-pressed={human?.passed === true} onClick={() => rate(1)}>{t("trace.good")}</button>
                <button className="btn small" aria-pressed={human?.passed === false} onClick={() => rate(0)}>{t("trace.bad")}</button>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
