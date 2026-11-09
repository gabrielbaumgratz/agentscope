"use client";
import Link from "next/link";
import { RangeKey, useRange } from "@/lib/hooks";
import { Key, useT } from "@/lib/i18n";
import type { Severity, Status } from "@/lib/types";

export function Mark({ size = 28 }: { size?: number }) {
  // Three staggered span bars inside a ring: the product's own waterfall, simplified.
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <rect x="2.5" y="2.5" width="27" height="27" rx="7" style={{ stroke: "var(--accent)" }} strokeWidth="1.5" />
      <rect x="8" y="9" width="9" height="3" rx="1" style={{ fill: "var(--text)" }} />
      <rect x="12" y="14.5" width="12" height="3" rx="1" style={{ fill: "var(--accent)" }} />
      <rect x="10" y="20" width="6" height="3" rx="1" style={{ fill: "var(--text)" }} />
    </svg>
  );
}

export function StatusLabel({ status }: { status: Status | string }) {
  const { t } = useT();
  return <span className="whitespace-nowrap"><span className={`dot ${status}`} />{t(`status.${status}` as Key)}</span>;
}

export function Sev({ severity }: { severity: Severity | string }) {
  const { t } = useT();
  return <span className={`sev ${severity}`}>{t(`sev.${severity}` as Key)}</span>;
}

export function Skeleton({ rows = 4, h = 14 }: { rows?: number; h?: number }) {
  const { t } = useT();
  return (
    <div role="status" aria-label={t("common.loading")} className="flex flex-col gap-3 py-1">
      {Array.from({ length: rows }, (_, i) => <div key={i} className="skel" style={{ height: h, width: `${90 - ((i * 13) % 40)}%` }} />)}
    </div>
  );
}

export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  const { t } = useT();
  return (
    <div className="error-box" role="alert">
      <span style={{ flex: 1 }}>{message}</span>
      {retry && <button className="btn small" onClick={retry}>{t("common.retry")}</button>}
    </div>
  );
}

export const Empty = ({ children }: { children: React.ReactNode }) => <div className="empty">{children}</div>;

export function Tabs<T extends string>({ value, onChange, items, label }: {
  value: T; onChange: (v: T) => void; items: { id: T; label: string; count?: number }[]; label: string;
}) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={value === it.id} className="tab" onClick={() => onChange(it.id)}>
          {it.label}{it.count !== undefined && <span className="count">{it.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function RangeTabs() {
  const { range, setRange } = useRange();
  const { t } = useT();
  const items: { id: RangeKey; label: string }[] = [{ id: "24h", label: t("range.24h") }, { id: "7d", label: t("range.7d") }, { id: "30d", label: t("range.30d") }];
  return (
    <div className="range" role="tablist" aria-label={t("range.label")} data-tour="range">
      {items.map((it) => (
        <button key={it.id} role="tab" aria-selected={range === it.id} className="tab" onClick={() => setRange(it.id)}>{it.label}</button>
      ))}
    </div>
  );
}

export function Panel({ title, meta, link, children, className = "", tour }: {
  title?: string; meta?: React.ReactNode; link?: { href: string; label: string }; children: React.ReactNode; className?: string; tour?: string;
}) {
  return (
    <section className={`panel ${className}`} data-tour={tour}>
      {title && (
        <header>
          <h2>{title}</h2>
          {meta && <span className="meta">{meta}</span>}
          {link && <Link className="link" href={link.href}>{link.label}</Link>}
        </header>
      )}
      {children}
    </section>
  );
}

export function Kpi({ label, value, unit, delta, deltaBad, selected, onSelect }: {
  label: string; value: string; unit?: string; delta?: string | null; deltaBad?: boolean; selected?: boolean; onSelect?: () => void;
}) {
  const body = (
    <>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{value}{unit && <span className="unit">{unit}</span>}</div>
      {delta && <div className="kpi-delta" style={deltaBad ? { color: "var(--negative)" } : undefined}>{delta}</div>}
    </>
  );
  return onSelect
    ? <button className="kpi" aria-pressed={!!selected} onClick={onSelect}>{body}</button>
    : <div className="kpi">{body}</div>;
}

export function IconBtn({ children, ...p }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className="btn small" {...p}>{children}</button>;
}

/** Copy-to-clipboard id chip */
export function CopyId({ id }: { id: string }) {
  const { t } = useT();
  const shown = id.length > 12 ? id.slice(0, 8) + "…" : id;
  return (
    <button className="mono" style={{ background: "none", border: 0, color: "var(--text-2)", fontSize: 12, padding: 0 }}
      title={t("common.copyId")} aria-label={`${shown} (${t("common.copyId")})`}
      onClick={() => { void navigator.clipboard?.writeText(id); }}>
      {shown}
    </button>
  );
}

/** Light/dark switch. Follows the system until the user picks; the choice is remembered. */
export function ThemeToggle({ className = "", tip = true }: { className?: string; tip?: boolean }) {
  const { t } = useT();
  function toggle() {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("agentscope.theme", next); } catch { /* private mode */ }
  }
  return (
    <button className={`theme-toggle ${className}`} onClick={toggle} aria-label={t("theme.switch")} data-tour="theme">
      <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
        <circle cx="10" cy="10" r="7" /><path d="M10 3a7 7 0 0 1 0 14z" fill="currentColor" />
      </svg>
      {tip && <span className="tip" aria-hidden>{t("theme.tip")}</span>}
    </button>
  );
}

/** Quiet signature: who made this, with a link to the author's portfolio. */
export function Credit({ className = "" }: { className?: string }) {
  const { t } = useT();
  return (
    <div className={`credit ${className}`}>
      <a href="https://gabrielbaumgratz.com.br" target="_blank" rel="noopener noreferrer">
        <span className="brand-mark" aria-hidden />
        <span>{t("credit.madeBy")} <span className="credit-name">Gabriel Baumgratz</span> · {t("credit.free")}</span>
      </a>
    </div>
  );
}
