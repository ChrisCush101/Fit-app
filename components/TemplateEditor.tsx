"use client";

import { useState } from "react";
import { DEFAULT_REST, MODE_LABEL, REST_OPTIONS, type Mode, type Template, type TplItem } from "@/lib/liveWorkout";
import ExercisePicker from "./ExercisePicker";

/** Build or edit a workout template: a name, exercises, how many sets, and rest time. */
export default function TemplateEditor({ initial, known, modeFor, onSave, onCancel }: {
  initial?: Template; known: string[]; modeFor: (name: string) => Mode; onSave: (t: { id?: string; name: string; exercises: TplItem[] }) => Promise<string | null>; onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [items, setItems] = useState<TplItem[]>(initial?.exercises ?? []);
  const [adding, setAdding] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (i: number, p: Partial<TplItem>) => setItems((l) => l.map((x, k) => (k === i ? { ...x, ...p } : x)));
  const move = (i: number, d: number) => setItems((l) => { const n = [...l]; const j = i + d; if (j < 0 || j >= n.length) return l; [n[i], n[j]] = [n[j], n[i]]; return n; });

  async function save() {
    if (!name.trim()) { setErr("Give it a name."); return; }
    if (items.length === 0) { setErr("Add at least one exercise."); return; }
    setBusy(true);
    const e = await onSave({ id: initial?.id, name: name.trim(), exercises: items });
    setBusy(false);
    if (e) setErr(e);
  }

  return (
    <div className="card">
      <h2 style={{ marginTop: 0 }}>{initial ? "Edit template" : "New template"}</h2>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name, e.g. Push Day" aria-label="Template name" />
      {items.map((t, i) => (
        <div key={i} className="item">
          <div className="row spread" style={{ gap: 8 }}>
            <div className="row-title">{t.name}</div>
            <div className="row" style={{ gap: 4 }}>
              <button onClick={() => move(i, -1)} aria-label="Move up" disabled={i === 0}>↑</button>
              <button onClick={() => move(i, 1)} aria-label="Move down" disabled={i === items.length - 1}>↓</button>
              <button onClick={() => setItems((l) => l.filter((_, k) => k !== i))} aria-label="Remove exercise">✕</button>
            </div>
          </div>
          <div className="row" style={{ gap: 8, flexWrap: "wrap", marginTop: 6 }}>
            <label className="row-sub">Sets <input type="number" min={1} max={20} value={t.sets} onChange={(e) => set(i, { sets: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })} style={{ width: 64, margin: 0 }} /></label>
            <label className="row-sub">Rest <select value={t.rest} onChange={(e) => set(i, { rest: Number(e.target.value) })} style={{ width: "auto", margin: 0 }}>
              {REST_OPTIONS.map((r) => <option key={r} value={r}>{r === 0 ? "Off" : r < 60 ? `${r}s` : `${r / 60 % 1 ? (r / 60).toFixed(1) : r / 60} min`}</option>)}
            </select></label>
            <label className="row-sub"><select value={t.mode} onChange={(e) => set(i, { mode: e.target.value as Mode })} style={{ width: "auto", margin: 0 }} aria-label="Tracking type">
              {(Object.keys(MODE_LABEL) as Mode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}
            </select></label>
          </div>
        </div>
      ))}
      <button style={{ width: "100%", marginTop: 8 }} onClick={() => setAdding(true)}>+ Add exercise</button>
      {err && <p className="sub" style={{ color: "var(--bad)" }}>{err}</p>}
      <div className="row" style={{ gap: 8, marginTop: 10 }}>
        <button className="primary" onClick={save} disabled={busy}>{busy ? "Saving…" : "Save template"}</button>
        <button onClick={onCancel}>Cancel</button>
      </div>
      {adding && <ExercisePicker known={known} onClose={() => setAdding(false)} onPick={(n) => { setItems((l) => [...l, { name: n, mode: modeFor(n), sets: 3, rest: DEFAULT_REST }]); setAdding(false); }} />}
    </div>
  );
}
