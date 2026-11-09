"use client";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { en } from "./locales/en";
import { pt } from "./locales/pt";
import { es } from "./locales/es";

export type Locale = "en" | "pt" | "es";
export type Key = keyof typeof en;
export type Dict = Record<Key, string>;

const DICTS: Record<Locale, Dict> = { en, pt, es };
export const LOCALES: { id: Locale; label: string; short: string; intl: string }[] = [
  { id: "en", label: "English", short: "EN", intl: "en-US" },
  { id: "pt", label: "Português", short: "PT", intl: "pt-BR" },
  { id: "es", label: "Español", short: "ES", intl: "es-ES" },
];
const KEY = "agentscope.locale";

// Module-level mirror of the active locale so plain helpers (format.ts) can read it.
let current: Locale = "en";
export const getLocale = () => current;
export const intlLocale = () => LOCALES.find((l) => l.id === current)!.intl;

let cached: Locale | null = null;
const listeners = new Set<() => void>();

function detect(): Locale {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "en" || saved === "pt" || saved === "es") return saved;
  } catch { /* private mode */ }
  const n = (typeof navigator !== "undefined" ? navigator.language : "en").slice(0, 2).toLowerCase();
  return n === "pt" || n === "es" ? n : "en";
}
function snapshot(): Locale {
  if (cached === null) { cached = detect(); current = cached; }
  return cached;
}
export function setLocale(l: Locale) {
  cached = l; current = l;
  try { localStorage.setItem(KEY, l); } catch { /* ignore */ }
  document.documentElement.lang = LOCALES.find((x) => x.id === l)!.intl.slice(0, 2);
  listeners.forEach((f) => f());
}
const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

/** Translate outside React (api.ts error messages). Uses the active locale. */
export function translate(key: Key): string {
  return DICTS[current][key] ?? en[key];
}

/** `t(key, vars)` replaces {name} placeholders. `tn(key, n)` picks `${key}_one` or `${key}_other`. */
export function useT() {
  const locale = useSyncExternalStore(subscribe, snapshot, () => "en" as Locale);
  const dict = DICTS[locale];
  const t = useCallback((key: Key, vars?: Record<string, string | number>) => {
    let s: string = dict[key] ?? en[key];
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }, [dict]);
  const tn = useCallback((key: string, n: number, vars?: Record<string, string | number>) =>
    t((n === 1 ? `${key}_one` : `${key}_other`) as Key, { n, ...vars }), [t]);
  return { t, tn, locale };
}

/** Keeps <html lang> in sync after hydration. */
export function LangSync() {
  const { locale } = useT();
  useEffect(() => {
    const root = document.documentElement;
    root.lang = locale;
    // reveal the page once the right language has painted (cancelled if the locale changes again)
    const id = requestAnimationFrame(() => requestAnimationFrame(() => root.removeAttribute("data-pending")));
    return () => cancelAnimationFrame(id);
  }, [locale]);
  return null;
}

export function LangSwitcher({ className = "", direction = "right" }: { className?: string; direction?: "right" | "down" }) {
  const { t, locale } = useT();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
  }, [open]);

  const cur = LOCALES.find((l) => l.id === locale)!;
  return (
    <div className={`lang ${className}`} ref={box} data-tour="language">
      <button className="lang-btn" aria-haspopup="menu" aria-expanded={open} aria-label={`${cur.short}: ${t("lang.change")}`} onClick={() => setOpen(!open)}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
          <circle cx="10" cy="10" r="7" /><path d="M3 10h14M10 3c2.2 2 3.3 4.3 3.3 7s-1.1 5-3.3 7c-2.2-2-3.3-4.3-3.3-7S7.8 5 10 3z" />
        </svg>
        <span className="lang-code">{cur.short}</span>
      </button>
      {open && (
        <ul className={`lang-menu ${direction}`} role="menu">
          {LOCALES.map((l) => (
            <li key={l.id} role="none">
              <button role="menuitemradio" aria-checked={l.id === locale} onClick={() => { setLocale(l.id); setOpen(false); }}>
                <span>{l.label}</span><span className="muted">{l.short}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
