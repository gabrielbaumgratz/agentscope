import { Suspense } from "react";
import ProjectShell from "@/components/ProjectShell";

// useParams/usePathname are runtime values: the shell streams in behind a Suspense boundary.
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div style={{ padding: 32 }} className="muted">Loading…</div>}>
      <ProjectShell>{children}</ProjectShell>
    </Suspense>
  );
}
