"use client";

import { createContext, useContext } from "react";
import type { Session } from "@supabase/supabase-js";

export const SessionCtx = createContext<Session | null>(null);
export const useSession = () => useContext(SessionCtx);

/** The name someone typed at sign-up (kept on their account), or "" if none. */
export function fullName(s: Session | null): string {
  const n = s?.user.user_metadata?.full_name;
  return typeof n === "string" ? n.trim() : "";
}

/** First name for greetings. Falls back to "" so callers can pick a neutral greeting. */
export function firstName(s: Session | null): string {
  return fullName(s).split(/\s+/)[0] ?? "";
}

export function greeting(name: string, now = new Date()): string {
  const h = now.getHours();
  const part = h < 5 ? "Hey" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
  return name ? `${part}, ${name}` : part;
}
