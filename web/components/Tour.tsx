"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Key, useT } from "@/lib/i18n";

type Step = { target?: string; title: Key; body: Key; cta?: "settings" };

// Every step explains a real element of the screen. Nothing here depends on having data:
// the tour works on an empty account and never inserts sample content.
const STEPS: Step[] = [
  { title: "tour.welcome.title", body: "tour.welcome.body" },
  { target: "nav-overview", title: "tour.overview.title", body: "tour.overview.body" },
  { target: "nav-traces", title: "tour.traces.title", body: "tour.traces.body" },
  { target: "nav-issues", title: "tour.issues.title", body: "tour.issues.body" },
  { target: "nav-compare", title: "tour.compare.title", body: "tour.compare.body" },
  { target: "nav-evals", title: "tour.evals.title", body: "tour.evals.body" },
  { target: "nav-settings", title: "tour.settings.title", body: "tour.settings.body" },
  { target: "range", title: "tour.range.title", body: "tour.range.body" },
  { target: "kpis", title: "tour.kpis.title", body: "tour.kpis.body" },
  { target: "chart", title: "tour.chart.title", body: "tour.chart.body" },
  { target: "attention", title: "tour.attention.title", body: "tour.attention.body" },
  { target: "models", title: "tour.models.title", body: "tour.models.body" },
  { target: "recent", title: "tour.recent.title", body: "tour.recent.body" },
  { title: "tour.done.title", body: "tour.done.body", cta: "settings" },
];

const DONE_KEY = "agentscope.tour.v1";
const REPLAY_KEY = "agentscope.tour.replay";
/** Replay from anywhere (Settings): the tour explains the overview, so go there first. */
export function replayTour(go: (path: string) => void, projectId: string) {
  try { sessionStorage.setItem(REPLAY_KEY, "1"); } catch { /* ignore */ }
  go(`/p/${projectId}/overview`);
}

const find = (id?: string) => (id ? document.querySelector<HTMLElement>(`[data-tour="${id}"]`) : null);

export function Tour({ projectId, onOverview }: { projectId: string; onOverview: boolean }) {
  const { t } = useT();
  const router = useRouter();
  const [active, setActive] = useState(false);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [card, setCard] = useState<{ left: number; top: number } | null>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);

  // First visit: open once, on the overview. Replay: the help button fires EVENT.
  useEffect(() => {
    let seen = true;
    try { seen = localStorage.getItem(DONE_KEY) === "1"; } catch { /* private mode: do not nag */ }
    const begin = () => { setI(0); setActive(true); };
    let replay = false;
    try { replay = onOverview && sessionStorage.getItem(REPLAY_KEY) === "1"; if (replay) sessionStorage.removeItem(REPLAY_KEY); } catch { /* ignore */ }
    const timer = onOverview && (replay || !seen) ? setTimeout(begin, replay ? 400 : 900) : undefined;
    return () => clearTimeout(timer);
  }, [onOverview]);

  const close = useCallback((finished = true) => {
    setActive(false);
    if (finished) try { localStorage.setItem(DONE_KEY, "1"); } catch { /* ignore */ }
  }, []);

  // Skip steps whose element is not on this page (e.g. the tour was replayed from another screen).
  const visible = STEPS.filter((s) => !s.target || find(s.target));
  const step = visible[Math.min(i, visible.length - 1)];
  const last = i >= visible.length - 1;

  const place = useCallback(() => {
    const el = find(step?.target);
    if (!el) { setRect(null); setCard(null); return; }
    const r = el.getBoundingClientRect();
    setRect(r);
    const cw = Math.min(360, window.innerWidth - 24);
    const ch = cardRef.current?.offsetHeight ?? 200;
    const narrow = window.innerWidth < 760;
    let left: number, top: number;
    if (narrow) { left = 12; top = Math.max(12, window.innerHeight - ch - 76); }
    else if (r.right + cw + 24 < window.innerWidth && r.width < window.innerWidth * 0.6 && r.left < 120) { left = r.right + 14; top = r.top + r.height / 2 - ch / 2; }
    else if (r.bottom + ch + 24 < window.innerHeight) { left = r.left; top = r.bottom + 14; }
    else { left = r.left; top = r.top - ch - 14; }
    left = Math.max(12, Math.min(left, window.innerWidth - cw - 12));
    top = Math.max(12, Math.min(top, window.innerHeight - ch - 12));
    setCard({ left, top });
  }, [step]);

  useLayoutEffect(() => {
    if (!active || !step) return;
    const el = find(step.target);
    el?.scrollIntoView({ block: "center", behavior: "instant" as ScrollBehavior });
    const raf = requestAnimationFrame(place); // measure after layout; also gives the real card height
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [active, step, place]);

  useEffect(() => {
    if (!active) return;
    nextRef.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") setI((n) => Math.min(n + 1, visible.length - 1));
      else if (e.key === "ArrowLeft") setI((n) => Math.max(n - 1, 0));
      else if (e.key === "Tab") {
        // keep keyboard focus inside the card: everything behind the dim layer is unreachable
        const items = cardRef.current?.querySelectorAll<HTMLElement>("button");
        if (!items?.length) return;
        const first = items[0], last = items[items.length - 1];
        const at = document.activeElement;
        if (!cardRef.current?.contains(at)) { e.preventDefault(); nextRef.current?.focus(); }
        else if (e.shiftKey && at === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [active, close, visible.length, i]);

  if (!active || !step) return null;
  const centered = !step.target || !rect || !card;
  const pad = 6;
  return (
    <div className="tour" role="presentation">
      <div className="tour-block" onClick={() => close()} aria-hidden />
      {rect && <div className="tour-spot" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} aria-hidden />}
      <div
        ref={cardRef} className={`tour-card ${centered ? "center" : ""}`} role="dialog" aria-label={t("tour.label")}
        style={centered ? (step.target ? { visibility: "hidden" } : undefined) : { left: card!.left, top: card!.top }}
      >
        <div className="tour-count">{t("tour.step", { n: i + 1, total: visible.length })}</div>
        <h2>{t(step.title)}</h2>
        <p>{t(step.body)}</p>
        <div className="tour-actions">
          <button className="btn small" onClick={() => close()}>{t("tour.skip")}</button>
          <span style={{ flex: 1 }} />
          {i > 0 && <button className="btn small" onClick={() => setI(i - 1)}>{t("tour.back")}</button>}
          {last ? (
            <button ref={nextRef} className="btn primary small" onClick={() => { close(); if (step.cta === "settings") router.push(`/p/${projectId}/settings`); }}>
              {step.cta === "settings" ? t("tour.connect") : t("tour.finish")}
            </button>
          ) : (
            <button ref={nextRef} className="btn primary small" onClick={() => setI(i + 1)}>{t("tour.next")}</button>
          )}
        </div>
      </div>
    </div>
  );
}
