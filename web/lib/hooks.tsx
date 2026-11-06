"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError } from "./api";

export type Query<T> = { data: T | null; error: string | null; loading: boolean; reload: () => void };

/** Fetch `path` (null = skip). Re-runs when path/params change. Stale responses are discarded. */
export function useApi<T>(path: string | null, params?: Record<string, string | number | boolean | undefined | null>): Query<T> {
  const [tick, setTick] = useState(0);
  const key = `${path}?${JSON.stringify(params ?? {})}#${tick}`;
  // The result remembers which request produced it, so `loading` is derived, not stored.
  const [res, setRes] = useState<{ key: string; data: T | null; error: string | null } | null>(null);

  useEffect(() => {
    if (path === null) return;
    let live = true;
    api<T>(path, { params })
      .then((d) => { if (live) setRes({ key, data: d, error: null }); })
      .catch((e: unknown) => { if (live) setRes({ key, data: null, error: e instanceof ApiError ? e.message : "Something went wrong" }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  const loading = path !== null && res?.key !== key;
  // keep showing the previous data while a refetch is in flight (no flash of skeleton on filter changes)
  return { data: res?.data ?? null, error: res && res.key === key ? res.error : null, loading, reload };
}

// ---- time range shared across a project's screens ----
export type RangeKey = "24h" | "7d" | "30d";
const HOURS: Record<RangeKey, number> = { "24h": 24, "7d": 168, "30d": 720 };
const RangeCtx = createContext<{ range: RangeKey; setRange: (r: RangeKey) => void; since: string; until: string }>({
  range: "7d", setRange: () => {}, since: "", until: "",
});

export function RangeProvider({ children }: { children: React.ReactNode }) {
  const [range, setRangeState] = useState<RangeKey>("7d");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    try {
      const r = localStorage.getItem("agentscope.range") as RangeKey | null;
      // eslint-disable-next-line react-hooks/set-state-in-effect -- restoring a persisted preference after hydration
      if (r && r in HOURS) setRangeState(r);
    } catch { /* ignore */ }
  }, []);
  const setRange = useCallback((r: RangeKey) => {
    setRangeState(r);
    setNow(Date.now());
    try { localStorage.setItem("agentscope.range", r); } catch { /* ignore */ }
  }, []);
  const value = useMemo(() => {
    // Round to the minute so the query key stays stable between renders.
    const until = new Date(Math.ceil(now / 60_000) * 60_000);
    return { range, setRange, until: until.toISOString(), since: new Date(until.getTime() - HOURS[range] * 3_600_000).toISOString() };
  }, [range, now, setRange]);
  return <RangeCtx.Provider value={value}>{children}</RangeCtx.Provider>;
}
export const useRange = () => useContext(RangeCtx);
