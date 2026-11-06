"use client";
import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { tokenStore } from "@/lib/api";
import { RangeProvider, useApi } from "@/lib/hooks";
import type { Project } from "@/lib/types";
import { Mark, ThemeToggle } from "@/components/ui";

const ICONS: Record<string, string> = {
  overview: "M3 3h6v6H3zM11 3h6v4h-6zM11 9h6v8h-6zM3 11h6v6H3z",
  traces: "M3 5h14M3 10h10M3 15h6",
  issues: "M10 3l8 14H2zM10 8v4M10 14.5v.5",
  compare: "M5 3v14M10 7v10M15 3v14",
  evals: "M3 10l4 4 10-9",
  settings: "M10 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM10 2v2M10 16v2M2 10h2M16 10h2M4.5 4.5L6 6M14 14l1.5 1.5M4.5 15.5L6 14M14 6l1.5-1.5",
};
const NAV = [
  ["overview", "Overview"], ["traces", "Traces"], ["issues", "Issues"], ["compare", "Compare"], ["evals", "Evals"],
] as const;

function Icon({ d }: { d: string }) {
  return <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>;
}

export default function ProjectShell({ children }: { children: React.ReactNode }) {
  const { projectId } = useParams<{ projectId: string }>();
  const pathname = usePathname();
  const router = useRouter();
  const projects = useApi<Project[]>(tokenStore.get() ? "/v1/projects" : null);

  useEffect(() => {
    if (!tokenStore.get()) router.replace("/login");
    else try { localStorage.setItem("agentscope.project", projectId); } catch { /* ignore */ }
  }, [projectId, router]);

  const section = pathname.split("/")[3];
  const link = (id: string, label: string) => (
    <Link key={id} href={`/p/${projectId}/${id}`} aria-current={section === id ? "page" : undefined} aria-label={label}>
      <Icon d={ICONS[id]} /><span className="tip" aria-hidden>{label}</span>
    </Link>
  );

  return (
    <div className="shell">
      <aside className="rail">
        <Link href="/" className="mark" aria-label="AgentScope home"><Mark /></Link>
        <nav aria-label="Main">
          {NAV.map(([id, label]) => link(id, label))}
          <span className="group-gap" />
          {link("settings", "Settings")}
          <ThemeToggle />
          <button className="rail-btn" aria-label="Sign out" onClick={() => { tokenStore.clear(); router.replace("/login"); }}>
            <Icon d="M8 3H4v14h4M12 6l4 4-4 4M16 10H7" /><span className="tip" aria-hidden>Sign out</span>
          </button>
        </nav>
      </aside>
      <div className="main">
        <RangeProvider>
          <div className="canvas">
            <div className="scope">
              <label className="sr-only" htmlFor="proj">Project</label>
              <select id="proj" value={projectId} onChange={(e) => router.push(`/p/${e.target.value}/${section ?? "overview"}`)}>
                {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                {!projects.data && <option value={projectId}>Project {projectId}</option>}
              </select>
            </div>
            {children}
          </div>
        </RangeProvider>
      </div>
    </div>
  );
}

