"use client";
import { useMemo } from "react";
import { fmtMs } from "@/lib/format";
import { useT } from "@/lib/i18n";
import type { Span } from "@/lib/types";

type Row = { span: Span; depth: number };

const GLYPH: Record<string, string> = {
  agent: "M2 7h10M7 2v10", llm: "M2 3h10v6H6l-3 3V9H2z", tool: "M3 11l5-5M9 2a3 3 0 0 0-3 4l-4 4 2 2 4-4a3 3 0 0 0 4-3l-2 2-2-2z",
  retriever: "M6 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM9 9l3 3", chain: "M2 7h4M8 7h4M5 4h4M5 10h4", custom: "M7 2l5 5-5 5-5-5z",
};

export function KindIcon({ kind }: { kind: string }) {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={GLYPH[kind] ?? GLYPH.custom} />
    </svg>
  );
}

/** Depth-first flatten so children sit under their parent, ordered by start time. */
export function flatten(spans: Span[]): Row[] {
  const ids = new Set(spans.map((s) => s.span_id));
  const kids = new Map<string | null, Span[]>();
  for (const s of spans) {
    const k = s.parent_span_id && ids.has(s.parent_span_id) ? s.parent_span_id : null;
    kids.set(k, [...(kids.get(k) ?? []), s]);
  }
  const out: Row[] = [];
  const walk = (parent: string | null, depth: number) => {
    for (const s of (kids.get(parent) ?? []).sort((a, b) => +new Date(a.started_at) - +new Date(b.started_at))) {
      out.push({ span: s, depth });
      walk(s.span_id, depth + 1);
    }
  };
  walk(null, 0);
  return out;
}

/** The trace timeline: every span as a bar on one shared time axis. */
export function Waterfall({ spans, selected, onSelect, flagged }: {
  spans: Span[]; selected: string | null; onSelect: (id: string) => void; flagged: Map<string, string>;
}) {
  const { rows, t0, total } = useMemo(() => {
    const rows = flatten(spans);
    const t0 = Math.min(...spans.map((s) => +new Date(s.started_at)));
    const end = Math.max(...spans.map((s) => +new Date(s.ended_at ?? s.started_at)));
    return { rows, t0, total: Math.max(end - t0, 1) };
  }, [spans]);
  const { t } = useT();
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="wf" role="listbox" aria-label={t("trace.spans")}>
      <div className="wf-axis">
        <span />
        <div className="ticks">{ticks.map((f) => <span key={f} style={{ left: `${f * 100}%` }}>{fmtMs(total * f)}</span>)}</div>
        <span />
      </div>
      {rows.map(({ span, depth }) => {
        const left = ((+new Date(span.started_at) - t0) / total) * 100;
        const width = ((span.duration_ms ?? 0) / total) * 100;
        const flag = flagged.get(span.span_id);
        const cls = ["wf-bar", span.kind, span.status === "error" ? "error" : "", flag && span.status !== "error" ? "flag" : ""].join(" ");
        return (
          <button key={span.span_id} role="option" aria-selected={selected === span.span_id} className="wf-row"
            onClick={() => onSelect(span.span_id)}>
            <div className="wf-name" style={{ paddingLeft: depth * 14 }}>
              <span className="kind"><KindIcon kind={span.kind} /></span>
              <span className="label" title={span.name}>{span.name}</span>
              {flag && <span className="wf-flag" title={flag} aria-hidden />}
            </div>
            <div className="wf-track">
              <div className={cls} style={{ left: `${left}%`, width: `max(${width}%, 2px)` }} />
            </div>
            <div className="wf-dur">{fmtMs(span.duration_ms)}</div>
            <span className="sr-only">{`, ${span.kind}${span.status === "error" ? ", " + t("insp.failed") : ""}${flag ? ", " + flag : ""}`}</span>
          </button>
        );
      })}
    </div>
  );
}
