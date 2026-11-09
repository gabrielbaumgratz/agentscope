import { useEffect } from "react";

/** Per-screen document title ("Traces · AgentScope"): tabs, history and screen readers all use it. */
export function usePageTitle(title: string | null | undefined) {
  useEffect(() => { document.title = title ? `${title} · AgentScope` : "AgentScope"; }, [title]);
}
