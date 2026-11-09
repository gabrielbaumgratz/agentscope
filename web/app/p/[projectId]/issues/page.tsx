"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { relTime } from "@/lib/format";
import { issueLabel, issueMessage } from "@/lib/issues";
import type { Issue, Project } from "@/lib/types";
import { Empty, ErrorBox, Sev, Skeleton, Tabs } from "@/components/ui";

type Tab = "open" | "resolved" | "ignored";
const TYPES = ["tool_loop", "tool_cycle", "repeated_failure", "tool_error", "agent_failure", "excessive_steps", "empty_output", "latency_anomaly", "token_anomaly", "cost_anomaly"];

export default function Issues() {
  const { projectId } = useParams<{ projectId: string }>();
  const { t, tn } = useT();
  usePageTitle(t("nav.issues"));
  const [tab, setTab] = useState<Tab>("open");
  const [type, setType] = useState("");
  const base = `/v1/projects/${projectId}`;
  const res = useApi<Issue[]>(`${base}/issues`, { status: tab, type, limit: 200 });
  const summary = useApi<{ type: string; severity: string; count: number }[]>(`${base}/issues/summary`);
  const project = useApi<Project>(base);
  const canEdit = project.data?.role === "owner" || project.data?.role === "editor";
  const [err, setErr] = useState<string | null>(null);

  async function setStatus(id: number, status: Tab) {
    setErr(null);
    try { await api(`${base}/issues/${id}`, { method: "PATCH", body: { status } }); res.reload(); summary.reload(); }
    catch (e) { setErr((e as Error).message); }
  }
  const byType = new Map<string, number>();
  summary.data?.forEach((s) => byType.set(s.type, (byType.get(s.type) ?? 0) + s.count));
  const total = [...byType.values()].reduce((a, b) => a + b, 0);

  return (
    <>
      <div className="title-row"><div><h1>{t("nav.issues")}</h1>
        <p className="sub">{summary.data ? (total ? <><strong>{tn("issues.open", total)}</strong> {tn("issues.kinds", byType.size)}</> : t("issues.none")) : t("common.loading")}</p></div></div>
      <Tabs label={t("issues.stateLabel")} value={tab} onChange={setTab} items={[{ id: "open", label: t("issues.tab.open") }, { id: "resolved", label: t("issues.tab.resolved") }, { id: "ignored", label: t("issues.tab.ignored") }]} />
      <div style={{ display: "flex", gap: 12, margin: "16px 0", alignItems: "center" }}>
        <label className="sr-only" htmlFor="t">{t("issues.type")}</label>
        <select id="t" className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">{t("issues.allTypes")}</option>
          {TYPES.map((k) => <option key={k} value={k}>{t(`issue.${k}` as Key)}{byType.get(k) ? ` (${byType.get(k)})` : ""}</option>)}
        </select>
      </div>
      {err && <ErrorBox message={err} />}
      {res.error ? <ErrorBox message={res.error} retry={res.reload} /> : !res.data ? <Skeleton rows={8} h={18} /> : res.data.length === 0 ? <Empty>{t(`issues.empty.${tab}` as Key)}</Empty> : (
        <div className="tbl-wrap" tabIndex={0}><table className="tbl">
          <thead><tr><th className="fit">{t("col.severity")}</th><th>{t("col.issue")}</th><th className="tbl-hide-sm">{t("col.run")}</th><th className="num">{t("col.detected")}</th>{canEdit && <th className="num"><span className="sr-only">{t("common.actions")}</span></th>}</tr></thead>
          <tbody>{res.data.map((i) => (
            <tr key={i.id}>
              <td className="fit"><Sev severity={i.severity} /></td>
              <td style={{ maxWidth: 420 }}><span className="name">{issueLabel(t, i.type)}</span><div className="sub" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{issueMessage(t, i)}</div></td>
              <td className="tbl-hide-sm" style={{ maxWidth: 200 }}><Link href={`/p/${projectId}/traces/${i.trace_id}`} style={{ textDecoration: "underline", textDecorationColor: "var(--control)" }}>{i.trace_name}</Link></td>
              <td className="num muted">{relTime(i.created_at)}</td>
              {canEdit && <td className="num fit" style={{ whiteSpace: "nowrap" }}>
                {tab === "open" ? <>
                  <button className="btn small" onClick={() => setStatus(i.id, "resolved")}>{t("issues.resolve")}</button>{" "}
                  <button className="btn small" onClick={() => setStatus(i.id, "ignored")}>{t("issues.ignore")}</button></>
                  : <button className="btn small" onClick={() => setStatus(i.id, "open")}>{t("issues.reopen")}</button>}
              </td>}
            </tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}
