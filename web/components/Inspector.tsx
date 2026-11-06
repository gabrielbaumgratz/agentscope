"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { fmtCost, fmtMs, fmtTokens } from "@/lib/format";
import type { Replay, Span } from "@/lib/types";
import { KindIcon } from "./Waterfall";
import Link from "next/link";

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
        <dt>Kind</dt><dd>{span.kind}{span.status === "error" && <span className="pill neg" style={{ marginLeft: 8 }}>Failed</span>}</dd>
        <dt>Duration</dt><dd>{fmtMs(span.duration_ms)}</dd>
        {span.model && <><dt>Model</dt><dd>{span.model}</dd></>}
        {(span.input_tokens > 0 || span.output_tokens > 0) && <>
          <dt>Tokens</dt><dd>{fmtTokens(span.input_tokens)} in · {fmtTokens(span.output_tokens)} out</dd>
          <dt>Cost</dt><dd>{fmtCost(span.cost_usd)}</dd></>}
        <dt>Span id</dt><dd className="mono" style={{ fontSize: 12 }}>{span.span_id}</dd>
      </dl>
      {span.error && <><div className="sect-title">Error</div><pre className="codeblock mono neg">{span.error}</pre></>}
      {span.input != null && <><div className="sect-title">Input</div><Messages value={span.input} /></>}
      {span.output != null && <><div className="sect-title">Output</div><pre className="codeblock mono">{text(span.output)}</pre></>}
      {Object.keys(span.attributes ?? {}).length > 0 && <><div className="sect-title">Attributes</div><pre className="codeblock mono">{text(span.attributes)}</pre></>}

      {isLlm && canEdit && (
        <>
          <div className="sect-title" style={{ marginTop: 24 }}>Replay this call</div>
          <p className="hint" style={{ margin: "0 0 10px" }}>Re-runs this LLM call with the recorded input. Tool calls are never re-executed.</p>
          <div className="field" style={{ marginBottom: 10 }}><label htmlFor="rm">Model</label>
            <input id="rm" className="input mono" value={model} onChange={(e) => setModel(e.target.value)} placeholder="gpt-4o-mini" /></div>
          <div className="field" style={{ marginBottom: 10 }}><label htmlFor="rp">System prompt</label>
            <textarea id="rp" className="textarea" rows={4} value={prompt} onChange={(e) => setPrompt(e.target.value)} /></div>
          <button className="btn primary small" onClick={replay} disabled={busy}>{busy ? "Running…" : "Replay"}</button>
          {err && <div className="error-box" role="alert" style={{ marginTop: 10 }}>{err}</div>}
          {res && (
            <div style={{ marginTop: 14 }}>
              <div className="muted" style={{ marginBottom: 6 }}>
                {res.model} · {fmtMs(res.latency_ms)} · {fmtTokens(res.input_tokens)} in / {fmtTokens(res.output_tokens)} out · {fmtCost(res.cost_usd)} ·{" "}
                {res.changed ? "output changed" : "same output"}
              </div>
              <div className="sect-title" style={{ marginTop: 0 }}>New output</div>
              <pre className="codeblock mono">{text(res.new_output)}</pre>
              {res.saved_trace_id && <p style={{ marginBottom: 0 }}><Link href={`/p/${projectId}/traces/${res.saved_trace_id}`} className="muted" style={{ textDecoration: "underline" }}>Open the saved replay run</Link></p>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
