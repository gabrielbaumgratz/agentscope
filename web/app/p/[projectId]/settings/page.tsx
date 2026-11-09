"use client";
import { useParams, useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, API_BASE } from "@/lib/api";
import { useApi } from "@/lib/hooks";
import { Key, LOCALES, setLocale, useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import { fmtDateTime, fmtInt, relTime } from "@/lib/format";
import { setThemeMode, ThemeMode, useThemeMode } from "@/lib/theme";
import type { ApiKey, Member, PricesOut, Project } from "@/lib/types";
import { Empty, ErrorBox, Panel, Skeleton } from "@/components/ui";
import { replayTour } from "@/components/Tour";

function Segmented<T extends string>({ label, value, onChange, items }: {
  label: string; value: T; onChange: (v: T) => void; items: { id: T; label: string }[];
}) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} type="button" role="radio" aria-checked={value === it.id} onClick={() => onChange(it.id)}>{it.label}</button>
      ))}
    </div>
  );
}

export default function Settings() {
  const { projectId } = useParams<{ projectId: string }>();
  const router = useRouter();
  const { t, locale } = useT();
  usePageTitle(t("nav.settings"));
  const theme = useThemeMode();
  const base = `/v1/projects/${projectId}`;
  const project = useApi<Project>(base);
  const isOwner = project.data?.role === "owner";
  const keys = useApi<ApiKey[]>(isOwner ? `${base}/api-keys` : null);
  const members = useApi<Member[]>(isOwner ? `${base}/members` : null);
  const prices = useApi<PricesOut>(`${base}/prices`);
  const [kname, setKname] = useState("");
  const [scopes, setScopes] = useState<string[]>(["ingest"]);
  const [created, setCreated] = useState<string | null>(null);
  const [mail, setMail] = useState("");
  const [role, setRole] = useState("viewer");
  const [pm, setPm] = useState({ model: "", i: "", o: "" });
  const [note, setNote] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const priceInput = useRef<HTMLInputElement>(null);

  const run = async (fn: () => Promise<unknown>) => { setErr(null); try { await fn(); } catch (e) { setErr((e as Error).message); } };
  const createKey = (e: React.FormEvent) => { e.preventDefault(); void run(async () => {
    const k = await api<{ key: string }>(`${base}/api-keys`, { method: "POST", body: { name: kname, scopes } });
    setCreated(k.key); setKname(""); keys.reload();
  }); };
  const toggleScope = (s: string) => setScopes((x) => x.includes(s) ? x.filter((y) => y !== s) : [...x, s]);
  const canPrice = project.data?.role === "owner" || project.data?.role === "editor";

  const savePrice = (e: React.FormEvent) => { e.preventDefault(); setNote(null); void run(async () => {
    const r = await api<{ recomputed_spans: number }>(`${base}/prices`, {
      method: "PUT", body: { model: pm.model.trim(), input_per_mtok: Number(pm.i), output_per_mtok: Number(pm.o) },
    });
    setNote(r.recomputed_spans > 0 ? t("set.recomputed", { n: fmtInt(r.recomputed_spans) }) : t("set.priceSaved"));
    setPm({ model: "", i: "", o: "" }); prices.reload();
  }); };

  const snippet = `pip install ./sdk/python   # ${t("start.fromRepo")}

import agentscope
agentscope.init(api_key="${created ?? "asc_…"}", endpoint="${API_BASE}")

@agentscope.observe()
def my_agent(question): ...`;

  return (
    <>
      <div className="title-row"><div><h1>{t("nav.settings")}</h1><p className="sub">{project.data ? t("set.sub", { name: project.data.name, role: t(`role.${project.data.role}` as Key) }) : t("common.loading")}</p></div></div>
      {err && <ErrorBox message={err} />}
      <div className="stack">
        <Panel title={t("set.connect")}>
          <pre className="codeblock mono" style={{ maxHeight: "none" }}>{snippet}</pre>
          <p className="hint" style={{ marginBottom: 0 }}>{t("set.otel", { url: `${API_BASE}/v1/otlp/traces` })}</p>
        </Panel>

        <Panel title={t("set.appearance")}>
          <div className="prefs">
            <div className="field"><span className="lbl" id="lbl-theme">{t("set.theme")}</span>
              <Segmented<ThemeMode> label={t("set.theme")} value={theme} onChange={setThemeMode}
                items={[{ id: "system", label: t("set.theme.system") }, { id: "light", label: t("set.theme.light") }, { id: "dark", label: t("set.theme.dark") }]} /></div>
            <div className="field"><span className="lbl">{t("set.language")}</span>
              <Segmented label={t("set.language")} value={locale} onChange={setLocale}
                items={LOCALES.map((l) => ({ id: l.id, label: l.label }))} /></div>
            <div className="field"><span className="lbl">{t("set.tourTitle")}</span>
              <div style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                <button className="btn" onClick={() => replayTour((path) => router.push(path), projectId)}>{t("set.tourBtn")}</button>
                <span className="hint">{t("set.tourBody")}</span>
              </div></div>
          </div>
        </Panel>

        {isOwner && (
          <Panel title={t("set.keys")} meta={t("set.keysMeta")}>
            {created && <div className="panel" style={{ background: "var(--raised)", marginBottom: 16 }} role="status">
              <div className="muted" style={{ marginBottom: 6 }}>{t("set.copyNow")}</div>
              <code className="mono" style={{ overflowWrap: "anywhere" }}>{created}</code>{" "}
              <button className="btn small" style={{ marginLeft: 8 }} onClick={() => { void navigator.clipboard?.writeText(created); }}>{t("start.copy")}</button></div>}
            {keys.error ? <ErrorBox message={keys.error} retry={keys.reload} /> : !keys.data ? <Skeleton /> : keys.data.length === 0 ? <Empty>{t("set.keysNone")}</Empty> : (
              <div className="tbl-wrap" tabIndex={0}><table className="tbl">
                <thead><tr><th>{t("set.name")}</th><th>{t("set.key")}</th><th>{t("set.scopes")}</th><th className="num">{t("set.lastUsed")}</th><th className="num"><span className="sr-only">{t("common.actions")}</span></th></tr></thead>
                <tbody>{keys.data.map((k) => (
                  <tr key={k.id} style={k.revoked_at ? { opacity: 0.45 } : undefined}>
                    <td className="name">{k.name}</td><td className="id">{k.prefix}…</td><td>{k.scopes.join(", ")}</td>
                    <td className="num muted">{k.last_used_at ? relTime(k.last_used_at) : t("set.never")}</td>
                    <td className="num fit">{k.revoked_at ? <span className="muted">{t("set.revokedOn", { d: fmtDateTime(k.revoked_at).slice(0, 10) })}</span>
                      : <button className="btn small danger" onClick={() => { if (confirm(t("set.confirmRevoke", { name: k.name }))) void run(async () => { await api(`${base}/api-keys/${k.id}`, { method: "DELETE" }); keys.reload(); }); }}>{t("set.revoke")}</button>}</td>
                  </tr>))}</tbody></table></div>
            )}
            <form onSubmit={createKey} style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="kn">{t("set.newKey")}</label><input id="kn" className="input" value={kname} onChange={(e) => setKname(e.target.value)} required maxLength={120} placeholder="production" /></div>
              <fieldset style={{ border: 0, padding: 0, margin: 0, display: "flex", gap: 14, height: 34, alignItems: "center" }}>
                <legend className="sr-only">{t("set.scopes")}</legend>
                {["ingest", "read", "admin"].map((s) => <label key={s} style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={scopes.includes(s)} onChange={() => toggleScope(s)} />{s}</label>)}
              </fieldset>
              <button className="btn primary" disabled={!scopes.length}>{t("set.createKey")}</button>
            </form>
          </Panel>
        )}

        {isOwner && (
          <Panel title={t("set.members")}>
            {members.data && <div className="tbl-wrap" tabIndex={0}><table className="tbl"><thead><tr><th>{t("set.member")}</th><th>{t("set.role")}</th><th className="num"><span className="sr-only">{t("common.actions")}</span></th></tr></thead>
              <tbody>{members.data.map((m) => (
                <tr key={m.user_id}><td><span className="name">{m.name || m.email}</span><div className="sub">{m.email}</div></td><td>{t(`role.${m.role}` as Key)}</td>
                  <td className="num fit"><button className="btn small danger" onClick={() => void run(async () => { await api(`${base}/members/${m.user_id}`, { method: "DELETE" }); members.reload(); })}>{t("set.remove")}</button></td></tr>))}</tbody></table></div>}
            <form onSubmit={(e) => { e.preventDefault(); void run(async () => { await api(`${base}/members`, { method: "POST", body: { email: mail, role } }); setMail(""); members.reload(); }); }}
              style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="me">{t("set.addByEmail")}</label><input id="me" type="email" className="input" value={mail} onChange={(e) => setMail(e.target.value)} required /></div>
              <div className="field"><label htmlFor="mr">{t("set.role")}</label><select id="mr" className="select" value={role} onChange={(e) => setRole(e.target.value)}>{["viewer", "editor", "owner"].map((r) => <option key={r} value={r}>{t(`role.${r}` as Key)}</option>)}</select></div>
              <button className="btn">{t("set.addMember")}</button>
            </form>
            <p className="hint" style={{ marginBottom: 0 }}>{t("set.rolesHint")}</p>
          </Panel>
        )}

        <Panel title={t("set.prices")} meta={t("set.pricesMeta")}>
          <p className="hint" style={{ margin: "0 0 16px" }}>{t("set.pricesHelp")}</p>
          {!prices.data ? <Skeleton /> : (
            <>
              {prices.data.unpriced.length > 0 && (
                <div className="notice" role="status">
                  <strong>{t("set.unpriced")}</strong>
                  <div className="rows">
                    {prices.data.unpriced.map((u) => (
                      <div key={u.model}>
                        <div className="grow"><div className="t mono">{u.model}</div><div className="s">{t("set.unpricedRow", { calls: fmtInt(u.calls), tokens: fmtInt(u.tokens) })}</div></div>
                        {canPrice && <button className="btn small" onClick={() => { setPm({ model: u.model, i: "", o: "" }); priceInput.current?.focus(); }}>{t("set.setPrice")}</button>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {prices.data.prices.length === 0 ? <Empty>{t("set.pricesNone")}</Empty> : (
                <div className="tbl-wrap" tabIndex={0}><table className="tbl">
                  <thead><tr><th>{t("col.model")}</th><th className="num">{t("set.input")}</th><th className="num">{t("set.output")}</th><th className="num"><span className="sr-only">{t("common.actions")}</span></th></tr></thead>
                  <tbody>{prices.data.prices.map((p) => (
                    <tr key={p.model}><td className="id">{p.model}</td><td className="num">{p.input_per_mtok.toFixed(2)}</td><td className="num">{p.output_per_mtok.toFixed(2)}</td>
                      <td className="num fit">{canPrice && <button className="btn small danger" onClick={() => { if (confirm(t("set.confirmRemovePrice", { model: p.model }))) void run(async () => { await api(`${base}/prices`, { method: "DELETE", params: { model: p.model } }); prices.reload(); }); }}>{t("set.removePrice")}</button>}</td></tr>
                  ))}</tbody></table></div>
              )}
            </>
          )}
          {note && <p role="status" className="pos" style={{ margin: "12px 0 0" }}>{note}</p>}
          {canPrice && (
            <form onSubmit={savePrice} style={{ display: "flex", gap: 12, alignItems: "end", flexWrap: "wrap", marginTop: 16 }}>
              <div className="field"><label htmlFor="pmm">{t("col.model")}</label><input id="pmm" className="input mono" list="seen-models" placeholder={t("set.modelPh")} value={pm.model} onChange={(e) => setPm({ ...pm, model: e.target.value })} required maxLength={128} />
                <datalist id="seen-models">{prices.data?.unpriced.map((u) => <option key={u.model} value={u.model} />)}</datalist></div>
              <div className="field"><label htmlFor="pmi">{t("set.inputLabel")}</label><input id="pmi" ref={priceInput} type="number" step="any" min="0" className="input" style={{ width: 120 }} value={pm.i} onChange={(e) => setPm({ ...pm, i: e.target.value })} required /></div>
              <div className="field"><label htmlFor="pmo">{t("set.outputLabel")}</label><input id="pmo" type="number" step="any" min="0" className="input" style={{ width: 120 }} value={pm.o} onChange={(e) => setPm({ ...pm, o: e.target.value })} required /></div>
              <button className="btn primary">{t("set.savePrice")}</button>
            </form>
          )}
        </Panel>

        <Panel title={t("set.privacy")}>
          <p style={{ margin: 0, color: "var(--text-2)", lineHeight: 1.6 }}>{t("set.privacyBody")}</p>
        </Panel>
      </div>
    </>
  );
}
