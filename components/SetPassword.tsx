"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

/** Shown after someone opens a reset-password email link, so they choose a new password instead of just being signed in. */
export default function SetPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (password !== again) { setMsg("The two passwords don't match."); return; }
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) setMsg(error.message);
    else onDone();
  }

  return (
    <main>
      <h1>Choose a new password</h1>
      <p className="sub">Pick a new password for your account.</p>
      <form className="card" onSubmit={submit}>
        <input type="password" placeholder="New password (8+ characters)" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        <input type="password" placeholder="Type it again" autoComplete="new-password" minLength={8} value={again} onChange={(e) => setAgain(e.target.value)} required />
        <button className="primary" disabled={busy}>{busy ? "…" : "Save new password"}</button>
        {msg && <p className="msg">{msg}</p>}
      </form>
    </main>
  );
}
