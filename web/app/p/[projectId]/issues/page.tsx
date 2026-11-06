"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { ISSUE_LABEL, relTime } from "@/lib/format";
import type { Issue, Project } from "@/lib/types";
import { Empty, ErrorBox, Sev, Skeleton, Tabs } from "@/components/ui";

type Tab = "open" | "resolved" | "ignored";

export default function Issues() {
  const { projectId } = useParams<{ projectId: string }>();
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
      <div className="title-row"><div><h1>Issues</h1>
        <p className="sub">{summary.data ? (total ? <><strong>{total} open</strong> across {byType.size} kinds of problem.</> : "Nothing open. Loops, repeated failures and anomalies are detected when a run finishes.") : "Loading…"}</p></div></div>
      <Tabs label="Issue state" value={tab} onChange={setTab} items={[{ id: "open", label: "Open" }, { id: "resolved", label: "Resolved" }, { id: "ignored", label: "Ignored" }]} />
      <div style={{ display: "flex", gap: 12, margin: "16px 0", alignItems: "center" }}>
        <label className="sr-only" htmlFor="t">Issue type</label>
        <select id="t" className="select" value={type} onChange={(e) => setType(e.target.value)}>
          <option value="">All types</option>
          {Object.entries(ISSUE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}{byType.get(k) ? ` (${byType.get(k)})` : ""}</option>)}
        </select>
      </div>
      {err && <ErrorBox message={err} />}
      {res.error ? <ErrorBox message={res.error} retry={res.reload} /> : !res.data ? <Skeleton rows={8} h={18} /> : res.data.length === 0 ? <Empty>No {tab} issues{type ? " of this type" : ""}.</Empty> : (
        <div className="tbl-wrap"><table className="tbl">
          <thead><tr><th className="fit">Severity</th><th>Issue</th><th className="tbl-hide-sm">Run</th><th className="num">Detected</th>{canEdit && <th className="num" />}</tr></thead>
          <tbody>{res.data.map((i) => (
            <tr key={i.id}>
              <td className="fit"><Sev severity={i.severity} /></td>
              <td style={{ maxWidth: 420 }}><span className="name">{ISSUE_LABEL[i.type] ?? i.type}</span><div className="sub" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>{i.message}</div></td>
              <td className="tbl-hide-sm" style={{ maxWidth: 200 }}><Link href={`/p/${projectId}/traces/${i.trace_id}`} style={{ textDecoration: "underline", textDecorationColor: "var(--control)" }}>{i.trace_name}</Link></td>
              <td className="num muted">{relTime(i.created_at)}</td>
              {canEdit && <td className="num fit" style={{ whiteSpace: "nowrap" }}>
                {tab === "open" ? <>
                  <button className="btn small" onClick={() => setStatus(i.id, "resolved")}>Resolve</button>{" "}
                  <button className="btn small" onClick={() => setStatus(i.id, "ignored")}>Ignore</button></>
                  : <button className="btn small" onClick={() => setStatus(i.id, "open")}>Reopen</button>}
              </td>}
            </tr>
          ))}</tbody></table></div>
      )}
    </>
  );
}
