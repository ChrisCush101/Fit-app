"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

/** First-time visitors create an account with their name, email and a password. Returning users just sign in. */
/** Email links (confirm, reset) must open the public website, because the iPhone app has no web address of its own. */
const siteUrl = () => process.env.NEXT_PUBLIC_SITE_URL || window.location.origin;

export default function Login() {
  const [mode, setMode] = useState<"up" | "in">("up");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    if (mode === "in") {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setMsg({ text: error.message, ok: false });
    } else {
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: { data: { full_name: name.trim() }, emailRedirectTo: siteUrl() },
      });
      if (error) setMsg({ text: error.message, ok: false });
      else if (!data.session) setMsg({ text: "Check your email and tap the confirmation link, then sign in.", ok: true });
    }
    setBusy(false);
  }

  async function reset() {
    if (!email.trim()) { setMsg({ text: "Type your email above first, then tap Forgot password.", ok: false }); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
    setMsg(error ? { text: error.message, ok: false } : { text: "If that email has an account, a reset link is on its way.", ok: true });
  }

  return (
    <main>
      <img src="/icon-192.png" alt="" width={72} height={72} style={{ borderRadius: 16, marginBottom: 12 }} />
      <h1>Time4Gains</h1>
      <p className="sub">{mode === "up" ? "Create your account to start tracking your lifts." : "Welcome back. Sign in to your account."}</p>
      <form className="card" onSubmit={submit}>
        {mode === "up" && (
          <input type="text" placeholder="First name (optional)" autoComplete="given-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
        )}
        <input type="email" placeholder="Email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input type="password" placeholder="Password (8+ characters)" autoComplete={mode === "in" ? "current-password" : "new-password"} minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} required />
        <button className="primary" disabled={busy}>{busy ? "…" : mode === "in" ? "Sign in" : "Create account"}</button>
        {msg && <p className={msg.ok ? "msg ok" : "msg"}>{msg.text}</p>}
      </form>
      {mode === "in" && <button className="link" onClick={reset}>Forgot password?</button>}
      <button className="link" onClick={() => { setMode(mode === "in" ? "up" : "in"); setMsg(null); }}>
        {mode === "in" ? "New here? Create your account" : "Already have an account? Sign in"}
      </button>
      <p className="row-sub" style={{ marginTop: 18 }}>By signing up you agree to the <Link href="/terms">terms</Link> and <Link href="/privacy">privacy policy</Link>.</p>
    </main>
  );
}
