"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { fmtCost, fmtDateTime, fmtInt, fmtMs, fmtTokens, ISSUE_LABEL } from "@/lib/format";
import type { Project, TraceDetail } from "@/lib/types";
import { CopyId, Empty, ErrorBox, Kpi, Panel, Sev, Skeleton, StatusLabel } from "@/components/ui";
import { Waterfall } from "@/components/Waterfall";
import { Inspector } from "@/components/Inspector";

export default function TracePage() {
  const { projectId, traceId } = useParams<{ projectId: string; traceId: string }>();
  const router = useRouter();
  const res = useApi<TraceDetail>(`/v1/projects/${projectId}/traces/${traceId}`);
  const project = useApi<Project>(`/v1/projects/${projectId}`);
  const [picked, setSel] = useState<string | null>(null);
  const [onlyFlagged, setOnlyFlagged] = useState<string | null>(null);
  const t = res.data;
  const canEdit = project.data?.role === "owner" || project.data?.role === "editor";

  const sel = picked ?? t?.spans.find((s) => s.kind === "llm")?.span_id ?? t?.spans[0]?.span_id ?? null;

  // span id -> what is wrong with it (shown as a marker on the timeline)
  const flagged = useMemo(() => {
    const m = new Map<string, string>();
    for (const i of t?.issues ?? []) if (i.status === "open") for (const id of i.span_ids) m.set(id, ISSUE_LABEL[i.type] ?? i.type);
    return m;
  }, [t]);
  const shown = useMemo(() => {
    if (!t) return [];
    const issue = t.issues.find((i) => String(i.id) === onlyFlagged);
    return issue ? t.spans.filter((s) => issue.span_ids.includes(s.span_id) || !s.parent_span_id) : t.spans;
  }, [t, onlyFlagged]);
  const span = t?.spans.find((s) => s.span_id === sel) ?? null;

  async function rate(score: number) {
    await api(`/v1/projects/${projectId}/traces/${traceId}/feedback`, { method: "POST", body: { score } });
    res.reload();
  }
  async function remove() {
    if (!confirm("Delete this run permanently?")) return;
    await api(`/v1/projects/${projectId}/traces/${traceId}`, { method: "DELETE" });
    router.push(`/p/${projectId}/traces`);
  }

  if (res.error) return <><div className="title-row"><h1>Run</h1></div><ErrorBox message={res.error} retry={res.reload} /></>;
  if (!t) return <><div className="title-row"><h1>Run</h1></div><Skeleton rows={8} h={20} /></>;

  const open = t.issues.filter((i) => i.status === "open");
  const human = t.evals.find((e) => e.source === "human");
  return (
    <>
      <div className="title-row">
        <div>
          <div className="muted" style={{ marginBottom: 6 }}><Link href={`/p/${projectId}/traces`}>Traces</Link> / <CopyId id={t.trace_id} /></div>
          <h1 style={{ display: "flex", gap: 14, alignItems: "baseline", flexWrap: "wrap" }}>{t.name} <span style={{ fontSize: 14, fontWeight: 400 }}><StatusLabel status={t.status} /></span></h1>
          <p className="sub">
            {open.length ? <><strong>{open.length} issue{open.length > 1 ? "s" : ""}</strong> detected: {open.map((i) => ISSUE_LABEL[i.type] ?? i.type).join(", ")}.</>
              : t.status === "error" ? "This run failed." : "No issues detected."}
            {" "}Started {fmtDateTime(t.started_at)}{t.prompt_version ? ` · prompt ${t.prompt_version}` : ""}{t.environment ? ` · ${t.environment}` : ""}
          </p>
        </div>
        {canEdit && <div className="actions"><button className="btn small danger" onClick={remove}>Delete run</button></div>}
      </div>

      <div className="stack">
        <div className="kpis" style={{ ["--n" as string]: 6 }}>
          <Kpi label="Duration" value={fmtMs(t.duration_ms)} />
          <Kpi label="Cost" value={fmtCost(t.cost_usd)} />
          <Kpi label="Tokens" value={fmtTokens(t.input_tokens + t.output_tokens)} delta={`${fmtTokens(t.input_tokens)} in · ${fmtTokens(t.output_tokens)} out`} />
          <Kpi label="LLM calls" value={fmtInt(t.llm_calls)} />
          <Kpi label="Tool calls" value={fmtInt(t.tool_calls)} />
          <Kpi label="Failed steps" value={fmtInt(t.error_count)} deltaBad={t.error_count > 0} delta={t.error_count ? "see timeline" : null} />
        </div>

        {open.length > 0 && (
          <Panel title="Detected issues" meta="select one to isolate its steps">
            <div className="rows">
              {open.map((i) => (
                <button key={i.id} onClick={() => setOnlyFlagged(onlyFlagged === String(i.id) ? null : String(i.id))} aria-pressed={onlyFlagged === String(i.id)}
                  style={{ background: "none", border: 0, textAlign: "left", width: "100%", borderTop: "1px solid var(--rule)", cursor: "pointer" }}>
                  <Sev severity={i.severity} />
                  <div className="grow"><div className="t">{ISSUE_LABEL[i.type] ?? i.type}</div><div className="s">{i.message}</div></div>
                  <span className="muted">{i.span_ids.length ? `${i.span_ids.length} steps` : ""}</span>
                </button>
              ))}
            </div>
          </Panel>
        )}

        <div className="grid split">
          <Panel title="Timeline" meta={`${t.span_count} steps${onlyFlagged ? " · filtered" : ""}`}>
            {t.spans.length === 0 ? <Empty>This run has no recorded steps.</Empty>
              : <Waterfall spans={shown} selected={sel} onSelect={setSel} flagged={flagged} />}
            <p className="hint" style={{ marginBottom: 0 }}>Blue: model calls · Grey: tool calls · Red: failed · Hatched: part of a detected issue.</p>
          </Panel>
          <Panel>{span ? <Inspector key={span.span_id} span={span} projectId={projectId} traceId={traceId} canEdit={canEdit} /> : <Empty>Select a step to inspect it.</Empty>}</Panel>
        </div>

        <div className="grid g-1-1">
          <Panel title="Evaluations" meta={t.evals.length ? `${t.evals.filter((e) => e.passed).length} of ${t.evals.length} passed` : ""}>
            {t.evals.length === 0 ? <Empty>No evaluations yet. Add rules under Evals.</Empty> : (
              <div className="rows">{t.evals.map((e) => (
                <div key={e.id}><div className="grow"><div className="t">{e.rule_name ?? (e.source === "human" ? "Human rating" : "Rule")}</div><div className="s">{e.detail || "–"}</div></div>
                  <span className={`pill ${e.passed ? "pos" : "neg"}`}>{e.passed ? "Pass" : "Fail"}</span></div>
              ))}</div>
            )}
          </Panel>
          <Panel title="Input and output">
            <div className="sect-title" style={{ marginTop: 0 }}>Input</div>
            <pre className="codeblock mono">{typeof t.input === "string" ? t.input : JSON.stringify(t.input, null, 2) ?? "–"}</pre>
            <div className="sect-title">Output</div>
            <pre className="codeblock mono">{typeof t.output === "string" ? t.output : JSON.stringify(t.output, null, 2) ?? "–"}</pre>
            {canEdit && (
              <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
                <span className="muted">Was this run good?</span>
                <button className="btn small" aria-pressed={human?.passed === true} onClick={() => rate(1)}>Good</button>
                <button className="btn small" aria-pressed={human?.passed === false} onClick={() => rate(0)}>Bad</button>
              </div>
            )}
          </Panel>
        </div>
      </div>
    </>
  );
}
