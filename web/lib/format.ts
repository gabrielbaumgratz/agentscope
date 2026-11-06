const nf0 = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

export const fmtInt = (n: number | null | undefined) => (n == null ? "–" : nf0.format(n));

export function fmtMs(ms: number | null | undefined): string {
  if (ms == null) return "–";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(ms < 10_000 ? 2 : 1)} s`;
  const m = Math.floor(ms / 60_000);
  return `${m} m ${Math.round((ms % 60_000) / 1000)} s`;
}

export function fmtCost(usd: number | null | undefined): string {
  if (usd == null) return "–";
  if (usd === 0) return "$0";
  if (usd < 0.01) return `$${usd.toFixed(4)}`;
  if (usd < 100) return `$${usd.toFixed(usd < 1 ? 3 : 2)}`;
  return `$${nf0.format(usd)}`;
}

export const fmtPct = (r: number | null | undefined, d = 1) => (r == null ? "–" : `${(r * 100).toFixed(d)}%`);

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  return n >= 100_000 ? `${(n / 1000).toFixed(0)}k` : nf0.format(n);
}

export function relTime(iso: string, now = Date.now()): string {
  const s = Math.max(0, (now - new Date(iso).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  if (s < 86400 * 14) return `${Math.floor(s / 86400)} d ago`;
  return new Date(iso).toISOString().slice(0, 10);
}

export const fmtDateTime = (iso: string) => {
  const d = new Date(iso);
  return `${d.toISOString().slice(0, 10)} ${d.toTimeString().slice(0, 8)}`;
};

export const short = (id: string, n = 8) => (id.length > n ? id.slice(0, n) + "…" : id);

/** Percent change as a signed string, or null when it is undefined (previous was zero). */
export function signedPct(cur: number, prev: number): string | null {
  if (!prev) return null;
  const p = ((cur - prev) / prev) * 100;
  return `${p >= 0 ? "+" : "−"}${Math.abs(p).toFixed(Math.abs(p) < 10 ? 1 : 0)}%`;
}

export const ISSUE_LABEL: Record<string, string> = {
  tool_loop: "Tool loop", tool_cycle: "Call cycle", repeated_failure: "Repeated failure", tool_error: "Tool error",
  agent_failure: "Run failed", excessive_steps: "Too many steps", empty_output: "Empty output",
  latency_anomaly: "Slow run", token_anomaly: "Token spike", cost_anomaly: "Cost spike",
};
