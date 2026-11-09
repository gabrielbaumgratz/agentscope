import { intlLocale } from "./i18n";

// All helpers read the active UI locale so numbers follow the language (2,8% in pt, 2.8% in en).
const num = (n: number, o?: Intl.NumberFormatOptions) => new Intl.NumberFormat(intlLocale(), o).format(n);

export const fmtInt = (n: number | null | undefined) => (n == null ? "–" : num(n, { maximumFractionDigits: 0 }));

export function fmtMs(ms: number | null | undefined): string {
  if (ms == null) return "–";
  if (ms < 1000) return `${Math.round(ms)} ms`;
  if (ms < 60_000) return `${num(ms / 1000, { minimumFractionDigits: ms < 10_000 ? 2 : 1, maximumFractionDigits: ms < 10_000 ? 2 : 1 })} s`;
  const m = Math.floor(ms / 60_000);
  return `${m} m ${Math.round((ms % 60_000) / 1000)} s`;
}

export function fmtCost(usd: number | null | undefined): string {
  if (usd == null) return "–";
  if (usd === 0) return "$0";
  if (usd < 0.01) return `$${num(usd, { minimumFractionDigits: 4, maximumFractionDigits: 4 })}`;
  if (usd < 100) { const d = usd < 1 ? 3 : 2; return `$${num(usd, { minimumFractionDigits: d, maximumFractionDigits: d })}`; }
  return `$${num(usd, { maximumFractionDigits: 0 })}`;
}

export const fmtPct = (r: number | null | undefined, d = 1) =>
  r == null ? "–" : `${num(r * 100, { minimumFractionDigits: d, maximumFractionDigits: d })}%`;

export function fmtTokens(n: number): string {
  if (n >= 1_000_000) return `${num(n / 1_000_000, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}M`;
  return n >= 100_000 ? `${num(n / 1000, { maximumFractionDigits: 0 })}k` : num(n, { maximumFractionDigits: 0 });
}

export function relTime(iso: string, now = Date.now()): string {
  const s = (new Date(iso).getTime() - now) / 1000; // negative = past
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: "auto" });
  const a = Math.abs(s);
  if (a < 60) return rtf.format(0, "second");
  if (a < 3600) return rtf.format(Math.round(s / 60), "minute");
  if (a < 86400) return rtf.format(Math.round(s / 3600), "hour");
  if (a < 86400 * 14) return rtf.format(Math.round(s / 86400), "day");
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
  const d = Math.abs(p) < 10 ? 1 : 0;
  return `${p >= 0 ? "+" : "−"}${num(Math.abs(p), { minimumFractionDigits: d, maximumFractionDigits: d })}%`;
}
