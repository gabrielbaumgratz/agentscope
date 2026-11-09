"use client";
import { useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { fmtCost, fmtMs, fmtTokens } from "@/lib/format";
import type { Replay, Span } from "@/lib/types";
import { KindIcon } from "./Waterfall";

function text(v: unknown): string {
  if (v == null) return "";
  return typeof v === "string" ? v : JSON.stringify(v, null, 2);
}

function Messages({ value }: { value: unknown }) {
  const msgs = value && typeof value === "object" && Array.isArray((value as { messages?: unknown }).messages) ? (value as { messages: { role?: string; content?: unknown }[] }).messages : null;
  if (!msgs) return <pre className="codeblock mono">{text(value)}</pre>;
  return (
    <div>
      {msgs.map((m, i) => (
        <div className="msg" key={i}>
          <div className="role">{m.role ?? "message"}</div>
          <pre className="codeblock mono">{text(m.content)}</pre>
        </div>
      ))}
    </div>
  );
}

export function Inspector({ span, projectId, traceId, canEdit }: { span: Span; projectId: string; traceId: string; canEdit: boolean }) {
  const { t } = useT();
  const isLlm = span.kind === "llm";
  const sys = Array.isArray((span.input as { messages?: unknown[] })?.messages)
    ? ((span.input as { messages: { role?: string; content?: string }[] }).messages.find((m) => m.role === "system")?.content ?? "") : "";
  const [model, setModel] = useState(span.model ?? "");
  const [prompt, setPrompt] = useState(sys);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [res, setRes] = useState<Replay | null>(null);

  async function replay() {
    setBusy(true); setErr(null);
    try {
      setRes(await api<Replay>(`/v1/projects/${projectId}/traces/${traceId}/replay`, {
        method: "POST",
        body: { span_id: span.span_id, model: model || undefined, system_prompt: prompt !== sys ? prompt : undefined, save: true },
      }));
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  return (
    <div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
        <span className="muted"><KindIcon kind={span.kind} /></span>
        <h2 style={{ fontSize: 16, overflowWrap: "anywhere" }}>{span.name}</h2>
      </div>
      <dl className="kv" style={{ margin: 0 }}>
        <dt>{t("insp.kind")}</dt><dd>{span.kind}{span.status === "error" && <span className="pill neg" style={{ marginLeft: 8 }}>{t("insp.failed")}</span>}</dd>
        <dt>{t("col.duration")}</dt><dd>{fmtMs(span.duration_ms)}</dd>
        {span.model && <><dt>{t("col.model")}</dt><dd>{span.model}</dd></>}
        {(span.input_tokens > 0 || span.output_tokens > 0) && <>
          <dt>{t("col.tokens")}</dt><dd>{t("trace.inOut", { i: fmtTokens(span.input_tokens), o: fmtTokens(span.output_tokens) })}</dd>
          <dt>{t("col.cost")}</dt><dd>{fmtCost(span.cost_usd)}</dd></>}
        <dt>{t("insp.spanId")}</dt><dd className="mono" style={{ fontSize: 12 }}>{span.span_id}</dd>
      </dl>
      {span.error && <><div className="sect-title">{t("insp.error")}</div><pre className="codeblock mono neg">{span.error}</pre></>}
      {span.input != null && <><div className="sect-title">{t("trace.input")}</div><Messages value={span.input} /></>}
      {span.output != null && <><div className="sect-title">{t("trace.output")}</div><pre className="codeblock mono">{text(span.output)}</pre></>}
      {Object.keys(span.attributes ?? {}).length > 0 && <><div className="sect-title">{t("insp.attributes")}</div><pre className="codeblock mono">{text(span.attributes)}</pre></>}

      {isLlm && canEdit && (
        <>
          <div className="sect-title" style={{ marginTop: 24 }}>{t("insp.replayTitle")}</div>
          <p className="hint" style={{ margin: "0 0 10px" }}>{t("insp.replayHint")}</p>
          <div className="field" style={{ marginBottom: 10 }}><label htmlFor="rm">{t("col.model")}</label>
            <input id="rm" className="input mono" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o-mini" /></div>
          <div className="field" style={{ marginBottom: 10 }}><label htmlFor="rp">{t("insp.systemPrompt")}</label>
            <textarea id="rp" className="textarea" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></div>
          <button className="btn primary small" onClick={replay} disabled={busy}>{busy ? t("insp.running") : t("insp.replay")}</button>
          {err && <div className="error-box" role="alert" style={{ marginTop: 10 }}>{err}</div>}
          {res && (
            <div style={{ marginTop: 14 }}>
              <div className="muted" style={{ marginBottom: 6 }}>
                {res.model} · {fmtMs(res.latency_ms)} · {t("insp.tokensInOut", { i: fmtTokens(res.input_tokens), o: fmtTokens(res.output_tokens) })} · {fmtCost(res.cost_usd)} ·{" "}
                {res.changed ? t("insp.changed") : t("insp.same")}
              </div>
              <div className="sect-title" style={{ marginTop: 0 }}>{t("insp.newOutput")}</div>
              <pre className="codeblock mono">{text(res.new_output)}</pre>
              {res.saved_trace_id && <p style={{ marginBottom: 0 }}><Link href={`/p/${projectId}/traces/${res.saved_trace_id}`} className="muted" style={{ textDecoration: "underline" }}>{t("insp.openSaved")}</Link></p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
