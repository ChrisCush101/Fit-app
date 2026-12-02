"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Session } from "@supabase/supabase-js";
import { supabase, supabaseConfigured } from "@/lib/supabase";
import { clearCaches } from "@/lib/offlineCache";
import { SessionCtx } from "@/lib/session";
import Login from "./Login";
import SetPassword from "./SetPassword";
import { FitnessIcon, SettingsIcon } from "./Icons";
import { usePrefs } from "./PrefsProvider";

const TABS = [
  { href: "/fitness", label: "Fitness", Icon: FitnessIcon },
  { href: "/settings", label: "Settings", Icon: SettingsIcon },
];

function Shell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // The workout logger is full screen, so the tab bar steps aside while you train.
  const training = pathname.startsWith("/fitness/workout");
  return (
    <>
      {children}
      {!training && (
        <nav className="tabbar" aria-label="Main">
          <div className="tabbar-inner" style={{ display: "flex" }}>
            {TABS.map((t) => (
              <div key={t.href} style={{ flex: 1 }}>
                <Link href={t.href} className={`tab ${pathname.startsWith(t.href) ? "active" : ""}`}>
                  <t.Icon />
                  <span>{t.label}</span>
                </Link>
              </div>
            ))}
          </div>
        </nav>
      )}
    </>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { adopt } = usePrefs();
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!supabaseConfigured) {
      setReady(true);
      return;
    }
    // The session is saved on this device and refreshed automatically, so people stay signed in until they tap Sign out.
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      if (event === "SIGNED_OUT") clearCaches();
      setSession(s);
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => { adopt(session?.user.user_metadata?.fit_prefs); }, [session, adopt]);

  // The privacy policy and terms must be readable without signing in.
  if (["/privacy", "/terms", "/support", "/credits"].some((x) => path === x || path === x + "/")) return <>{children}</>;

  if (!ready) return <main><p className="sub">Loading…</p></main>;

  if (!supabaseConfigured) {
    return (
      <main>
        <h1>Time4Gains</h1>
        <div className="card">
          <p>
            The app is running, but it can&apos;t find its database settings yet. Add
            <code> NEXT_PUBLIC_SUPABASE_URL </code> and
            <code> NEXT_PUBLIC_SUPABASE_ANON_KEY </code> in Vercel (Project Settings, then Environment
            Variables), then redeploy.
          </p>
        </div>
      </main>
    );
  }

  if (!session) return <Login />;

  // Arrived from a reset-password email: ask for a new password before anything else.
  if (recovering) return <SetPassword onDone={() => setRecovering(false)} />;

  return (
    <SessionCtx.Provider value={session}>
      <Shell>{children}</Shell>
    </SessionCtx.Provider>
  );
}
