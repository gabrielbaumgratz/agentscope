"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApi, useRange } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtCost, fmtInt, fmtMs, fmtTokens, relTime, short } from "@/lib/format";
import type { TracePage } from "@/lib/types";
import { Empty, ErrorBox, RangeTabs, Skeleton, StatusLabel, Tabs } from "@/components/ui";

type Tab = "all" | "error" | "running" | "issues";
const PAGE = 25;

export default function Traces() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { t, tn } = useT();
  usePageTitle(t("nav.traces"));
  const { since, until } = useRange();
  const [tab, setTab] = useState<Tab>("all");
  const [q, setQ] = useState("");
  const [debounced, setDebounced] = useState("");
  const [version, setVersion] = useState("");
  const [sort, setSort] = useState<"started_at" | "duration_ms" | "cost_usd">("started_at");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [offset, setOffset] = useState(0);

  useEffect(() => { const id = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(id); }, [q]);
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
      <div className="title-row"><div><h1>{t("nav.traces")}</h1><p className="sub">{t("traces.sub")}</p></div><div className="actions"><RangeTabs /></div></div>
      <Tabs label={t("traces.stateLabel")} value={tab} onChange={setTab} items={[
        { id: "all", label: t("traces.tab.all") }, { id: "error", label: t("traces.tab.error") }, { id: "running", label: t("traces.tab.running") }, { id: "issues", label: t("traces.tab.issues") }]} />
      <div style={{ display: "flex", gap: 12, alignItems: "center", margin: "16px 0", flexWrap: "wrap" }}>
        <label className="sr-only" htmlFor="q">{t("traces.search")}</label>
        <input id="q" className="input" style={{ width: 280 }} placeholder={t("traces.searchPh")} value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="sr-only" htmlFor="ver">{t("traces.version")}</label>
        <select id="ver" className="select" value={version} onChange={(e) => setVersion(e.target.value)}>
          <option value="">{t("traces.allVersions")}</option>
          {versions.data?.groups.map((g) => <option key={g.key} value={g.key}>{g.key}</option>)}
        </select>
        <span className="muted" style={{ marginLeft: "auto" }}>{d ? tn("traces.count", d.total, { n: fmtInt(d.total) }) : ""}</span>
      </div>

      {res.error ? <ErrorBox message={res.error} retry={res.reload} /> : !d ? <Skeleton rows={8} h={18} /> : d.items.length === 0 ? (
        <Empty>{debounced || version || tab !== "all" ? t("traces.noMatch") : t("traces.none")}</Empty>
      ) : (
        <>
          <div className="tbl-wrap" tabIndex={0}><table className="tbl">
            <thead><tr>
              <th>{t("col.run")}</th><th className="fit">{t("col.status")}</th><th className="tbl-hide-sm">{t("col.prompt")}</th><th className="tbl-hide-sm">{t("col.model")}</th>
              {th("duration_ms", t("col.duration"))}<th className="num tbl-hide-sm">{t("col.steps")}</th><th className="num tbl-hide-sm">{t("col.tokens")}</th>{th("cost_usd", t("col.cost"))}<th className="num">{t("col.issues")}</th>{th("started_at", t("col.started"))}
            </tr></thead>
            <tbody>{d.items.map((r) => (
              <tr key={r.trace_id} className="link" onClick={() => router.push(`/p/${projectId}/traces/${r.trace_id}`)}>
                <td style={{ maxWidth: 240 }}><Link className="name" href={`/p/${projectId}/traces/${r.trace_id}`}>{r.name}</Link>
                  <div className="sub mono" style={{ fontSize: 11 }}>{short(r.trace_id, 10)}</div></td>
                <td className="fit"><StatusLabel status={r.status} /></td>
                <td className="tbl-hide-sm">{r.prompt_version ?? <span className="muted">–</span>}</td>
                <td className="tbl-hide-sm" style={{ maxWidth: 130 }}>{r.model ?? <span className="muted">–</span>}</td>
                <td className="num">{fmtMs(r.duration_ms)}</td>
                <td className="num tbl-hide-sm">{r.span_count} <span className="muted">· {t("traces.tools", { n: r.tool_calls })}</span></td>
                <td className="num tbl-hide-sm">{fmtTokens(r.input_tokens + r.output_tokens)}</td>
                <td className="num">{fmtCost(r.cost_usd)}</td>
                <td className="num">{r.issue_count ? <span className="pill warn">{r.issue_count}</span> : <span className="muted">0</span>}</td>
                <td className="num muted">{relTime(r.started_at)}</td>
              </tr>
            ))}</tbody></table></div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 16 }}>
            <span className="muted">{t("traces.range", { a: d.offset + 1, b: Math.min(d.offset + PAGE, d.total), total: fmtInt(d.total) })}</span>
            <span style={{ flex: 1 }} />
            <button className="btn small" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("common.previous")}</button>
            <button className="btn small" disabled={offset + PAGE >= d.total} onClick={() => setOffset(offset + PAGE)}>{t("common.next")}</button>
          </div>
        </>
      )}
    </>
  );
}
