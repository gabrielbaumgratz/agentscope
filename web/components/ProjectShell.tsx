"use client";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { tokenStore } from "@/lib/api";
import { RangeProvider, useApi } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import type { Project } from "@/lib/types";
import { Credit, Mark } from "@/components/ui";
import { Tour } from "@/components/Tour";

const ICONS: Record<string, string> = {
  overview: "M3 3h6v6H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 11h6v6H3z",
  traces: "M3 5h14M3 10h10M3 15h6",
  issues: "M10 3l8 14H2zM10 8v4M10 14.5v.5",
  compare: "M5 3v14M10 7v10M15 3v14",
  evals: "M3 10l4 4 10-9",
  settings: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z",
  signout: "M8 3H4v14h4M12 6l4 4-4 4M16 10H7",
};
const NAV = ["overview", "traces", "issues", "compare", "evals"] as const;

function Icon({ d, vb = 20 }: { d: string; vb?: number }) {
  return <svg width="18" height="18" viewBox={`0 0 ${vb} ${vb}`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

export default function ProjectShell({ children }: { children: React.ReactNode }) {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const { t } = useT();
  const projects = useApi<Project[]>(tokenStore.get() ? "/v1/projects" : null);

  useEffect(() => {
    if (!tokenStore.get()) router.replace("/login");
    else try { localStorage.setItem("agentscope.project", projectId); } catch { /* ignore */ }
  }, [projectId, router]);

  const section = pathname.split("/")[3];
  const link = (id: string) => {
    const label = t(`nav.${id}` as Key);
    return (
      <Link key={id} href={`/p/${projectId}/${id}`} aria-current={section === id ? "page" : undefined} aria-label={label} data-tour={`nav-${id}`}>
        <Icon d={ICONS[id]} vb={id === "settings" ? 24 : 20} /><span className="tip" aria-hidden>{label}</span>
      </Link>
    );
  };

  return (
    <div className="shell">
      <a className="skip" href="#main">{t("common.skip")}</a>
      <aside className="rail">
        <Link href="/" className="mark" aria-label={t("nav.home")}><Mark /></Link>
        <nav aria-label={t("nav.main")}>
          {NAV.map((id) => link(id))}
          <span className="group-gap" />
          {link("settings")}
          <button className="rail-btn" aria-label={t("nav.signout")} onClick={() => { tokenStore.clear(); router.replace("/login"); }}>
            <Icon d={ICONS.signout} /><span className="tip" aria-hidden>{t("nav.signout")}</span>
          </button>
        </nav>
      </aside>
      <div className="main">
        <RangeProvider>
          <main id="main" className="canvas" tabIndex={-1}>
            <div className="scope">
              <label className="sr-only" htmlFor="proj">{t("nav.project")}</label>
              <select id="proj" value={projectId} onChange={(e) => router.push(`/p/${e.target.value}/${section ?? "overview"}`)}>
                {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                {!projects.data && <option value={projectId}>{t("nav.project")} {projectId}</option>}
              </select>
            </div>
            {children}
            <Credit />
          </main>
          <Tour projectId={projectId} onOverview={section === "overview"} />
        </RangeProvider>
      </div>
    </div>
  );
}
