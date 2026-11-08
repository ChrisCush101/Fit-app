"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const KEY = "fit_prefs_v1";

export const ACCENTS = [
  { key: "blue", label: "Blue", hex: "#0a84ff" },
  { key: "green", label: "Green", hex: "#30d158" },
  { key: "orange", label: "Orange", hex: "#ff9f0a" },
  { key: "red", label: "Red", hex: "#ff453a" },
  { key: "pink", label: "Pink", hex: "#ff375f" },
  { key: "purple", label: "Purple", hex: "#bf5af2" },
  { key: "teal", label: "Teal", hex: "#40c8e0" },
  { key: "yellow", label: "Yellow", hex: "#ffd60a" },
];

export type Prefs = { theme: "system" | "light" | "dark"; accent: string };
export const DEFAULTS: Prefs = { theme: "system", accent: "#0a84ff" };

const HEX = /^#[0-9a-f]{6}$/i;

/** Black or white text, whichever is easier to read on this color. */
export function onColor(hex: string): string {
  const n = parseInt(hex.slice(1), 16);
  const lin = (c: number) => { const v = c / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const L = 0.2126 * lin((n >> 16) & 255) + 0.7152 * lin((n >> 8) & 255) + 0.0722 * lin(n & 255);
  return L > 0.35 ? "#000000" : "#ffffff";
}

function sanitize(raw: unknown): Prefs {
  const r = (raw && typeof raw === "object" ? raw : {}) as Partial<Prefs>;
  return {
    theme: r.theme === "light" || r.theme === "dark" ? r.theme : "system",
    accent: typeof r.accent === "string" && HEX.test(r.accent) ? r.accent.toLowerCase() : DEFAULTS.accent,
  };
}

function apply(p: Prefs) {
  const r = document.documentElement;
  if (p.theme === "system") delete r.dataset.theme;
  else r.dataset.theme = p.theme;
  r.style.setProperty("--accent", p.accent);
  r.style.setProperty("--on-accent", onColor(p.accent));
}

type Ctx = { prefs: Prefs; update: (p: Partial<Prefs>) => void; adopt: (raw: unknown) => void };
const PrefsCtx = createContext<Ctx | null>(null);

export function usePrefs(): Ctx {
  const c = useContext(PrefsCtx);
  if (!c) throw new Error("usePrefs must be used inside PrefsProvider");
  return c;
}

export function PrefsProvider({ children }: { children: React.ReactNode }) {
  const [prefs, setPrefs] = useState<Prefs>(DEFAULTS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) setPrefs(sanitize(JSON.parse(raw)));
    } catch { /* use defaults */ }
    setLoaded(true);
  }, []);

  useEffect(() => { if (loaded) apply(prefs); }, [prefs, loaded]);

  const save = (p: Prefs) => {
    try { localStorage.setItem(KEY, JSON.stringify({ ...p, onAccent: onColor(p.accent) })); } catch { /* ignore */ }
  };

  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((prev) => {
      const next = sanitize({ ...prev, ...patch });
      save(next);
      // Also keep the look on their account so it follows them to a new phone (best effort).
      void supabase.auth.updateUser({ data: { fit_prefs: next } }).catch(() => {});
      return next;
    });
  }, []);

  /** Use look saved on the account when this device has none yet. */
  const adopt = useCallback((raw: unknown) => {
    if (!raw) return;
    try { if (localStorage.getItem(KEY)) return; } catch { /* ignore */ }
    const next = sanitize(raw);
    setPrefs(next);
    save(next);
  }, []);

  return <PrefsCtx.Provider value={{ prefs, update, adopt }}>{children}</PrefsCtx.Provider>;
}
