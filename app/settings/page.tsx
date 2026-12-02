"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { APP_VERSION } from "@/lib/appInfo";
import { supabase } from "@/lib/supabase";
import { fullName, useSession } from "@/lib/session";
import { downloadMyWorkouts } from "@/lib/exportCsv";
import { ACCENTS, usePrefs } from "@/components/PrefsProvider";


export default function SettingsPage() {
  const session = useSession();
  const { prefs, update } = usePrefs();
  const [name, setName] = useState("");
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { setName(fullName(session)); }, [session]);

  async function saveName() {
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ data: { full_name: name.trim() } });
    setBusy(false);
    setMsg(error ? { text: error.message, ok: false } : { text: "Saved.", ok: true });
  }

  async function exportAll() {
    setBusy(true);
    const err = await downloadMyWorkouts();
    setBusy(false);
    setMsg(err ? { text: err, ok: false } : { text: "Downloaded your workouts as a CSV file.", ok: true });
  }

  async function deleteAccount() {
    if (!window.confirm("Delete your account and every workout in it? This can't be undone.")) return;
    if (!window.confirm("Last check: really delete everything?")) return;
    setBusy(true);
    const { error } = await supabase.rpc("delete_my_account");
    if (error) { setBusy(false); setMsg({ text: error.message, ok: false }); return; }
    await supabase.auth.signOut();
  }

  const custom = !ACCENTS.some((a) => a.hex === prefs.accent);

  return (
    <main className="mid">
      <h1>Settings</h1>
      <p className="sub">{session?.user.email}</p>

      <div className="card">
        <h2>Your name</h2>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" maxLength={60} aria-label="Your name" />
        <button className="primary" disabled={busy || name.trim() === fullName(session)} onClick={saveName} style={{ marginTop: 10 }}>Save name</button>
      </div>

      <div className="card">
        <h2>Appearance</h2>
        <div className="seg" style={{ marginBottom: 14 }}>
          {(["system", "light", "dark"] as const).map((t) => (
            <button key={t} className={prefs.theme === t ? "on" : ""} onClick={() => update({ theme: t })}>{t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>
        <div className="kicker" style={{ marginBottom: 8 }}>Accent color</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
          {ACCENTS.map((a) => (
            <button
              key={a.key}
              aria-label={a.label}
              aria-pressed={prefs.accent === a.hex}
              onClick={() => update({ accent: a.hex })}
              style={{ width: 40, height: 40, minHeight: 40, padding: 0, borderRadius: "50%", background: a.hex, outline: prefs.accent === a.hex ? "3px solid var(--text)" : "none", outlineOffset: 2 }}
            />
          ))}
          <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="color"
              value={prefs.accent}
              onChange={(e) => update({ accent: e.target.value })}
              aria-label="Pick any color"
              style={{ width: 40, height: 40, padding: 0, border: "none", borderRadius: "50%", background: "none", outline: custom ? "3px solid var(--text)" : "none", outlineOffset: 2 }}
            />
            <span className="row-sub">Any color</span>
          </label>
        </div>
      </div>

      <div className="card">
        <h2>Your data</h2>
        <p className="row-sub" style={{ marginTop: 0 }}>Your workouts are yours. Download them anytime, or delete your account and everything in it.</p>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <button disabled={busy} onClick={exportAll}>Download my workouts (CSV)</button>
          <button className="link" style={{ color: "var(--bad)" }} disabled={busy} onClick={deleteAccount}>Delete my account</button>
        </div>
      </div>

      {msg && <p className={msg.ok ? "msg ok" : "msg"}>{msg.text}</p>}

      <div className="card">
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>

      <div className="card">
        <h2>About</h2>
        <p className="row-sub" style={{ marginTop: 0 }}>Time4Gains {APP_VERSION}. Strength estimates and stall alerts are simple math on what you log, not medical advice.</p>
        <p className="row-sub" style={{ margin: 0 }}>
          <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/support">Support</Link> · <Link href="/credits">Credits</Link>
        </p>
      </div>
    </main>
  );
}
