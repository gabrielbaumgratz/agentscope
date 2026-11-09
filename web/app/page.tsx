"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, tokenStore } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/title";
import type { Project } from "@/lib/types";
import { Mark } from "@/components/ui";

/** Entry point: send the user to their last project, or let them create the first one. */
export default function Home() {
  const router = useRouter();
  const { t } = useT();
  usePageTitle(t("home.title"));
  const [needsProject, setNeeds] = useState(false);
  const [name, setName] = useState("");
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!tokenStore.get()) { router.replace("/login"); return; }
    api<Project[]>("/v1/projects").then((ps) => {
      if (ps.length) {
        let last: number | null = null;
        try { last = Number(localStorage.getItem("agentscope.project")); } catch { /* ignore */ }
        router.replace(`/p/${ps.find((p) => p.id === last)?.id ?? ps[0].id}/overview`);
      } else setNeeds(true);
    }).catch((e) => setErr(e.message));
  }, [router]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    try {
      const p = await api<Project>("/v1/projects", { method: "POST", body: { name } });
      router.replace(`/p/${p.id}/overview`); // the guided tour and the first-run checklist start there
    } catch (e2) { setErr((e2 as Error).message); }
  }

  if (!needsProject) return <div style={{ padding: 32 }} className="muted">{err ?? t("common.loading")}</div>;
  return (
    <div className="auth" style={{ gridTemplateColumns: "1fr" }}>
      <div className="right">
        <form onSubmit={create}>
          <Mark size={36} />
          <h1>{t("home.title")}</h1>
          <p className="muted" style={{ margin: 0 }}>{t("home.body")}</p>
          <div className="field"><label htmlFor="pn">{t("home.name")}</label>
            <input id="pn" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={t("home.namePh")} required maxLength={120} autoFocus /></div>
          {err && <div className="error-box" role="alert">{err}</div>}
          <button className="btn primary" style={{ justifyContent: "center" }}>{t("home.create")}</button>
        </form>
      </div>
    </div>
  );
}
