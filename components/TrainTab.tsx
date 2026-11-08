"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useTemplates } from "@/lib/templateData";
import { DEFAULT_REST, clock0, flushPending, loadDraft, newDraft, pendingCount, prevMap, saveDraft, type Draft, type Template, type TplItem } from "@/lib/liveWorkout";
import type { Workout } from "@/lib/fitnessStats";
import TemplateEditor from "./TemplateEditor";

/** Start a workout: resume one in progress, use a template, or begin from scratch. */
export default function TrainTab({ workouts, onSynced }: { workouts: Workout[]; onSynced: () => void }) {
  const router = useRouter();
  const tpl = useTemplates();
  const prev = useMemo(() => prevMap(workouts), [workouts]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [edit, setEdit] = useState<Template | "new" | null>(null);
  const [waiting, setWaiting] = useState(0);

  useEffect(() => {
    setDraft(loadDraft());
    setWaiting(pendingCount());
    const run = async () => { if (pendingCount() === 0) return; const n = await flushPending(); setWaiting(pendingCount()); if (n > 0) onSynced(); };
    run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, [onSynced]);

  function start(name: string, items: TplItem[], templateId: string | null) {
    if (draft && !window.confirm("You have a workout in progress. Start a new one and throw that away?")) return;
    saveDraft(newDraft(name, items, templateId));
    router.push("/fitness/workout");
  }
  const modeFor = (n: string) => prev.get(n)?.mode ?? "wr";
  const known = [...new Set([...prev.keys(), ...tpl.templates.flatMap((t) => t.exercises.map((x) => x.name))])];
  const last = workouts[0];
  const repeat = () => {
    if (!last) return;
    const items: TplItem[] = last.exercises.map((name) => ({ name, mode: modeFor(name), rest: DEFAULT_REST, sets: Math.max(1, last.sets.filter((s) => s.exercise === name).length) }));
    start(last.name || "Workout", items, null);
  };

  if (edit) {
    return <TemplateEditor initial={edit === "new" ? undefined : edit} known={known} modeFor={modeFor} onCancel={() => setEdit(null)}
      onSave={async (t) => { const e = await tpl.save(t); if (!e) setEdit(null); return e; }} />;
  }

  return (
    <>
      {waiting > 0 && <p className="msg">{waiting} finished workout{waiting > 1 ? "s are" : " is"} saved on this phone and will upload when you have signal.</p>}
      {draft && (
        <div className="card" style={{ border: "1px solid var(--accent)" }}>
          <div className="row spread">
            <div>
              <div className="row-title">{draft.pausedAt ? "Workout paused" : "Workout in progress"}</div>
              <div className="row-sub">{draft.name || "Workout"} · started {clock0(draft.startedAt)}</div>
            </div>
            <button className="primary" onClick={() => router.push("/fitness/workout")}>Resume</button>
          </div>
        </div>
      )}
      <div className="row" style={{ gap: 8, marginBottom: 12 }}>
        <button className="primary" style={{ flex: 1 }} onClick={() => start("Workout", [], null)}>Start empty workout</button>
        {last && <button onClick={repeat}>Repeat last</button>}
      </div>

      <div className="row spread" style={{ marginBottom: 6 }}>
        <h2 style={{ margin: 0 }}>Templates</h2>
        <button onClick={() => setEdit("new")}>+ New</button>
      </div>
      {tpl.error && <p className="msg">{tpl.error}</p>}
      {!tpl.loading && tpl.templates.length === 0 && !tpl.error && <p className="row-sub">No templates yet. Build one for each workout day (Push, Pull, Legs…) and start it in one tap.</p>}
      {tpl.templates.map((t) => (
        <div key={t.id} className="card">
          <div className="row spread" style={{ gap: 8 }}>
            <div>
              <div className="row-title">{t.name}</div>
              <div className="row-sub">{t.exercises.map((e) => e.name.replace(/ \(.*\)$/, "")).join(", ") || "No exercises"}</div>
            </div>
            <button className="primary" onClick={() => start(t.name, t.exercises, t.id)}>Start</button>
          </div>
          <div className="row" style={{ gap: 12, marginTop: 6 }}>
            <button className="link" onClick={() => setEdit(t)}>Edit</button>
            <button className="link" style={{ color: "var(--bad)" }} onClick={() => { if (window.confirm(`Delete ${t.name}?`)) void tpl.remove(t.id); }}>Delete</button>
          </div>
        </div>
      ))}
    </>
  );
}
