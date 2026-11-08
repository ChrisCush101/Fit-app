"use client";

import { useMemo, useState } from "react";
import { BUILTIN_EXERCISES } from "@/lib/liveWorkout";
import { GROUP_ORDER, groupOf } from "@/lib/fitnessStats";

/** Search your exercises (history, templates and a built-in list) or create a new one. */
export default function ExercisePicker({ known, onPick, onClose }: { known: string[]; onPick: (name: string) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [group, setGroup] = useState("All");
  const all = useMemo(() => {
    const seen = new Set<string>();
    const out: string[] = [];
    for (const n of [...known, ...BUILTIN_EXERCISES]) { const k = n.toLowerCase(); if (!seen.has(k)) { seen.add(k); out.push(n); } }
    return out.sort((a, b) => a.localeCompare(b));
  }, [known]);
  const list = all.filter((n) => n.toLowerCase().includes(q.trim().toLowerCase()) && (group === "All" || groupOf(n) === group));
  const exact = all.some((n) => n.toLowerCase() === q.trim().toLowerCase());
  return (
    <div className="sheet-back" style={{ zIndex: 120 }} onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label="Add exercise" onClick={(e) => e.stopPropagation()}>
        <div className="row spread" style={{ marginBottom: 8 }}>
          <h2 style={{ margin: 0 }}>Add exercise</h2>
          <button onClick={onClose} aria-label="Close">✕</button>
        </div>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search or type a new exercise" aria-label="Search exercises" />
        <div className="row" style={{ gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {["All", ...GROUP_ORDER].map((g) => <button key={g} className={group === g ? "primary" : ""} style={{ fontSize: 13, padding: "4px 10px", minHeight: 0 }} onClick={() => setGroup(g)}>{g}</button>)}
        </div>
        {q.trim() && !exact && <button className="primary" style={{ width: "100%", marginBottom: 8 }} onClick={() => onPick(q.trim())}>Create “{q.trim()}”</button>}
        <div style={{ maxHeight: "50vh", overflowY: "auto" }}>
          {list.map((n) => (
            <button key={n} className="item" style={{ width: "100%", textAlign: "left" }} onClick={() => onPick(n)}>
              <div className="row-title">{n}</div>
              <div className="row-sub">{groupOf(n)}</div>
            </button>
          ))}
          {list.length === 0 && <p className="row-sub">No match. Tap Create to add it.</p>}
        </div>
      </div>
    </div>
  );
}
