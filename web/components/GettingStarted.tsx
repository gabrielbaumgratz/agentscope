"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, API_BASE } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { useT } from "@/lib/i18n";
import type { TracePage } from "@/lib/types";
import { ErrorBox, Panel, Tabs } from "@/components/ui";

type Lang = "python" | "ts" | "otel";

/** Shown while the project has received no run yet. Everything here is real: it creates a real
 *  key, shows the exact code to paste, and watches the API until the first real run arrives. */
export function GettingStarted({ projectId, canCreateKey, onFirstRun, onDismiss }: { projectId: string; canCreateKey: boolean; onFirstRun: () => void; onDismiss: () => void }) {
  const { t } = useT();
  const base = `/v1/projects/${projectId}`;
  const [key, setKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [lang, setLang] = useState<Lang>("python");
  const [copied, setCopied] = useState(false);
  const probe = useApi<TracePage>(`${base}/traces`, { limit: 1 });
  const arrived = (probe.data?.total ?? 0) > 0;

  // Poll for the first run every 4 s until it lands.
  useEffect(() => {
    if (arrived) { onFirstRun(); return; }
    const id = setInterval(probe.reload, 4000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- onFirstRun must fire once, when `arrived` flips
  }, [arrived, probe.reload]);

  async function createKey() {
    setBusy(true); setErr(null);
    try { setKey((await api<{ key: string }>(`${base}/api-keys`, { method: "POST", body: { name: t("start.keyName"), scopes: ["ingest"] } })).key); }
    catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  }

  const k = key ?? "asc_…";
  const code: Record<Lang, string> = {
    python: `pip install ./sdk/python   # ${t("start.fromRepo")}

import agentscope
agentscope.init(api_key="${k}", endpoint="${API_BASE}")

@agentscope.observe()
def my_agent(question):
    ...`,
    ts: `// ${t("start.fromRepo")}: npm install ./sdk/typescript
import * as agentscope from "@agentscope/sdk";

agentscope.init({ apiKey: "${k}", endpoint: "${API_BASE}" });

export const myAgent = agentscope.observe(async (question: string) => {
  // ...
});
await agentscope.flush();`,
    otel: `# ${t("start.otelNote")}
OTEL_EXPORTER_OTLP_TRACES_ENDPOINT=${API_BASE}/v1/otlp/traces
OTEL_EXPORTER_OTLP_HEADERS="Authorization=Bearer ${k}"`,
  };

  return (
    <Panel title={t("start.title")} meta={arrived ? t("start.doneShort") : t("start.waitingShort")} tour="start">
      <ol className="steps">
        <li>
          <h3>{t("start.s1.title")}</h3>
          <p className="muted">{t("start.s1.body")}</p>
          {key ? (
            <div className="keybox" role="status">
              <code className="mono">{key}</code>
              <button className="btn small" onClick={() => { void navigator.clipboard?.writeText(key); setCopied(true); }}>{copied ? t("start.copied") : t("start.copy")}</button>
              <span className="hint">{t("start.keyOnce")}</span>
            </div>
          ) : canCreateKey ? (
            <button className="btn primary small" onClick={createKey} disabled={busy}>{busy ? t("common.wait") : t("start.createKey")}</button>
          ) : <p className="hint">{t("start.askOwner")}</p>}
          {err && <ErrorBox message={err} />}
        </li>
        <li>
          <h3>{t("start.s2.title")}</h3>
          <Tabs label={t("start.s2.title")} value={lang} onChange={setLang} items={[{ id: "python", label: "Python" }, { id: "ts", label: "TypeScript" }, { id: "otel", label: "OpenTelemetry" }]} />
          <pre className="codeblock mono" style={{ maxHeight: "none", marginTop: 10 }}>{code[lang]}</pre>
        </li>
        <li>
          <h3>{t("start.s3.title")}</h3>
          {arrived ? (
            <div role="status" style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
              <span><span className="dot ok" />{t("start.arrived")}</span>
              <Link className="btn small" href={`/p/${projectId}/traces`}>{t("start.openTraces")}</Link>
              <button className="btn small" onClick={onDismiss}>{t("start.dismiss")}</button>
            </div>
          ) : (
            <p className="muted" role="status"><span className="dot running" />{t("start.waiting")}</p>
          )}
        </li>
      </ol>
    </Panel>
  );
}
