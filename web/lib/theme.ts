"use client";
import { useSyncExternalStore } from "react";

export type ThemeMode = "system" | "light" | "dark";
const KEY = "agentscope.theme";
const listeners = new Set<() => void>();

function read(): ThemeMode {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "light" || v === "dark") return v;
  } catch { /* private mode */ }
  return "system";
}

/** "system" removes the override so the page follows the OS (prefers-color-scheme). */
export function setThemeMode(mode: ThemeMode) {
  const root = document.documentElement;
  try {
    if (mode === "system") localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, mode);
  } catch { /* ignore */ }
  if (mode === "system") delete root.dataset.theme;
  else root.dataset.theme = mode;
  listeners.forEach((f) => f());
}

const subscribe = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f); }; };

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, read, () => "system" as ThemeMode);
}
