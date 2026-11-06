"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { fmtCost, fmtInt, fmtMs, fmtTokens, relTime, short } from "@/lib/format";
import type { TracePage } from "@/lib/types";
import { Empty, ErrorBox, RangeTabs, Skeleton, StatusLabel, Tabs } from "@/components/ui";

type Tab = "all" | "error" | "running" | "issues";
const PAGE = 25;

export default function Traces() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { since, until } = useRange();
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [version, setVersion] = useState("");
  const [sort, setSort] = useState<"started_at" | "duration_ms" | "cost_usd">("started_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [offset, setOffset] = useState(0);

  useEffect(() => { const t = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(t); }, [q]);
  useEffect(() => setOffset(0), [tab, debounced, version, sort, order, since]);

  const res = useApi<TracePage>(`/v1/projects/${projectId}/traces`, {
    since, until, q: debounced, prompt_version: version, sort, order, limit: PAGE, offset,
    status: tab === "error" || tab === "running" ? tab : undefined, has_issues: tab === "issues" ? true : undefined,
  });
  const versions = useApi<{ groups: { key: string }[] }>(`/v1/projects/${projectId}/compare`, { since, until, group_by: "prompt_version" });
  const d = res.data;

  const th = (key: typeof sort, label: string) => (
    <th className="num"><button className="sort" onClick={() => { if (sort === key) setOrder(order === "desc" ? "asc" : "desc"); else { setSort(key); setOrder("desc"); } }}>
      {label}{sort === key ? (order === "desc" ? " ↓" : " ↑") : ""}</button></th>
  );

  return (
    <>
      <div className="title-row"><div><h1>Traces</h1><p className="sub">Every agent run: steps, tool calls, tokens and cost.</p></div><div className="actions"><RangeTabs /></div></div>
      <Tabs label="Trace state" value={tab} onChange={setTab} items={[
        { id: "all", label: "All" }, { id: "error", label: "Failed" }, { id: "running", label: "Running" }, { id: "issues", label: "With issues" }]} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "16px 0", flexWrap: "wrap" }}>
        <label className="sr-only" htmlFor="q">Search runs</label>
        <input id="q" className="input" style={{ width: 280 }} placeholder="Search by name or id" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="sr-only" htmlFor="ver">Prompt version</label>
        <select id="ver" className="select" value={version} onChange={(e) => setVersion(e.target.value)}>
          <option value="">All prompt versions</option>
          {versions.data?.groups.map((g) => <option key={g.key} value={g.key}>{g.key}</option>)}
        </select>
        <span className="muted" style={{ marginLeft: "auto" }}>{d ? `${fmtInt(d.total)} run${d.total === 1 ? "" : "s"}` : ""}</span>
      </div>

      {res.error ? <ErrorBox message={res.error} retry={res.reload} /> : !d ? <Skeleton rows={8} h={18} /> : d.items.length === 0 ? (
        <Empty>{debounced || version || tab !== "all" ? "No runs match these filters." : "No runs in this window. Instrument an agent with the SDK and they will appear here."}</Empty>
      ) : (
        <>
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr>
              <th>Run</th><th className="fit">Status</th><th className="tbl-hide-sm">Prompt</th><th className="tbl-hide-sm">Model</th>
              {th("duration_ms", "Duration")}<th className="num tbl-hide-sm">Steps</th><th className="num tbl-hide-sm">Tokens</th>{th("cost_usd", "Cost")}<th className="num">Issues</th>{th("started_at", "Started")}
            </tr></thead>
            <tbody>{d.items.map((t) => (
              <tr key={t.trace_id} className="link" onClick={() => router.push(`/p/${projectId}/traces/${t.trace_id}`)}>
                <td style={{ maxWidth: 240 }}><Link className="name" href={`/p/${projectId}/traces/${t.trace_id}`}>{t.name}</Link>
                  <div className="sub mono" style={{ fontSize: 11 }}>{short(t.trace_id, 10)}</div></td>
                <td className="fit"><StatusLabel status={t.status} /></td>
                <td className="tbl-hide-sm">{t.prompt_version ?? <span className="muted">–</span>}</td>
                <td className="tbl-hide-sm" style={{ maxWidth: 130 }}>{t.model ?? <span className="muted">–</span>}</td>
                <td className="num">{fmtMs(t.duration_ms)}</td>
                <td className="num tbl-hide-sm">{t.span_count} <span className="muted">· {t.tool_calls} tools</span></td>
                <td className="num tbl-hide-sm">{fmtTokens(t.input_tokens + t.output_tokens)}</td>
                <td className="num">{fmtCost(t.cost_usd)}</td>
                <td className="num">{t.issue_count ? <span className="pill warn">{t.issue_count}</span> : <span className="muted">0</span>}</td>
                <td className="num muted">{relTime(t.started_at)}</td>
              </tr>
            ))}</tbody></table></div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16 }}>
            <span className="muted">{d.offset + 1}–{Math.min(d.offset + PAGE, d.total)} of {fmtInt(d.total)}</span>
            <span style={{ flex: 1 }} />
            <button className="btn small" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</button>
            <button className="btn small" disabled={offset + PAGE >= d.total} onClick={() => setOffset(offset + PAGE)}>Next</button>
          </div>
        </>
      )}
    </>
  );
}
