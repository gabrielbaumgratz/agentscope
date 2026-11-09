"use client";
import { useEffect, useState, useSyncExternalStore } from "react";
import { useT } from "@/lib/i18n";

type Row = { label: string; kind: "agent" | "llm" | "tool"; left: number; width: number };

// One run of an agent that keeps asking the same tool the same thing. Same bars as the real timeline.
const ROWS: Row[] = [
  { label: "support-agent", kind: "agent", left: 0, width: 100 },
  { label: "claude.chat", kind: "llm", left: 0, width: 13 },
  { label: "search_orders", kind: "tool", left: 14, width: 6 },
  { label: "claude.chat", kind: "llm", left: 22, width: 12 },
  { label: "search_orders", kind: "tool", left: 36, width: 6 },
  { label: "claude.chat", kind: "llm", left: 44, width: 12 },
  { label: "search_orders", kind: "tool", left: 58, width: 6 },
  { label: "claude.chat", kind: "llm", left: 66, width: 12 },
  { label: "search_orders", kind: "tool", left: 80, width: 6 },
];
const FLAG_AT = ROWS.length + 2;   // after every step has drawn, the repeated calls get marked
const BADGE_AT = FLAG_AT + 1;
const HOLD_UNTIL = BADGE_AT + 7;   // let the result sit, then replay from the start
const TICK_MS = 650;

function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
      mq.addEventListener("change", cb);
      return () => mq.removeEventListener("change", cb);
    },
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    () => false,
  );
}

export function LoopDemo() {
  const { t } = useT();
  const reduced = useReducedMotion();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (reduced) return;
    const id = setInterval(() => setTick((n) => (n + 1) % HOLD_UNTIL), TICK_MS);
    return () => clearInterval(id);
  }, [reduced]);

  // With reduced motion the finished picture is shown still: nothing travels, nothing loops.
  const step = reduced ? BADGE_AT : tick;
  const flagged = step >= FLAG_AT;
  return (
    <div className="loopdemo">
      <div role="img" aria-label={t("login.demo.aria")}>
      <div className="ld-rows" aria-hidden>
        {ROWS.map((r, i) => (
          <div key={i} className="ld-row" data-on={step >= i + 1 || undefined}>
            <span className="ld-label">{r.label}</span>
            <div className="wf-track">
              <div className={`wf-bar ${r.kind} ld-bar ${flagged && r.kind === "tool" ? "flag" : ""}`}
                style={{ left: `${r.left}%`, width: `${r.width}%` }} />
            </div>
          </div>
        ))}
      </div>
      <div className="ld-badge" data-on={step >= BADGE_AT || undefined} aria-hidden>
        <strong>{t("login.demo.badge")}</strong>
        <span>{t("login.demo.badgeSub")}</span>
      </div>
      </div>
      <p className="ld-caption">{t("login.demo.caption")}</p>
    </div>
  );
}
