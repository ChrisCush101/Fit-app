"use client";

import { cancelRestEnd, haptic, isNative, notifyAllowed, ensureNotifyPermission, scheduleRestEnd } from "@/lib/native";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useWorkoutSets } from "@/lib/fitnessData";
import { useTemplates } from "@/lib/templateData";
import { e1rm, fmtNum, isAssisted } from "@/lib/fitnessStats";
import {
  BUILTIN_EXERCISES, DEFAULT_REST, MAX_DROPS, MYO_MINIS, MYO_REST, dropSuggestion, isHeavyCompound, myoPlan, EDIT_KEY, KIND_LABEL, MODE_LABEL, REST_OPTIONS, activeMs, bell, blankSet, draftStats, fmtClock, limitOf, loadDraft, num,
  prSetIds, prevMap, saveDraft, saveEdited, saveFinished, savedMinutes, summarize, uid, unlockAudio,
  type Draft, type LEx, type LSet, type Mode, type SetKind, type Summary,
} from "@/lib/liveWorkout";
import ExercisePicker from "./ExercisePicker";
import WorkoutSummary from "./WorkoutSummary";

const KIND_CHAR: Record<SetKind, string> = { normal: "", warmup: "W", drop: "D", failure: "F", myo: "M", mini: "m" };
/** Where a set sits among your working sets (drop and myo mini-sets are extras, so "previous" skips them). */
const slotOf = (ex: LEx, si: number) => ex.sets.slice(0, si).filter((x) => x.kind !== "drop" && x.kind !== "mini").length;
const restText = (r: number) => (r === 0 ? "Off" : r < 60 ? `${r}s` : `${r % 60 ? (r / 60).toFixed(1) : r / 60} min`);
const clock = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}` : fmtClock(s));

type Drag = { id: string; dy: number; over: number };

/** The full-screen workout logger (and editor for saved workouts), a lot like Strong. */
export default function WorkoutScreen({ mode = "live" }: { mode?: "live" | "edit" }) {
  const edit = mode === "edit";
  const key = edit ? EDIT_KEY : undefined;
  const router = useRouter();
  const hist = useWorkoutSets();
  const tpl = useTemplates();
  const prev = useMemo(() => prevMap(hist.workouts), [hist.workouts]);
  const [draft, setDraftRaw] = useState<Draft | null>(null);
  const [ready, setReady] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [menu, setMenu] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [replacing, setReplacing] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);
  const [asTemplate, setAsTemplate] = useState(false);
  const [msg, setMsg] = useState("");
  const [kindMenu, setKindMenu] = useState<{ ei: number; si: number } | null>(null);
  const [editMin, setEditMin] = useState("");
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<null | { status: "synced" | "queued"; summary: Summary }>(null);
  const rang = useRef<number | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const cards = useRef<Map<string, HTMLDivElement>>(new Map());
  const [drag, setDrag] = useState<Drag | null>(null);
  const calcRef = useRef<() => void>(() => {});
  const dragRef = useRef<{ id: string; startY: number; startScroll: number; center0: number; lastY: number; timer: number | null; active: boolean; pid: number; el: HTMLElement } | null>(null);

  useEffect(() => {
    const d = loadDraft(key);
    if (!d) router.replace("/fitness"); else { setDraftRaw(d); if (edit) setEditMin(d.origMinutes ? String(d.origMinutes) : ""); }
    setReady(true);
  }, [router, key, edit]);

  const setDraft = (fn: (d: Draft) => Draft) => setDraftRaw((cur) => { if (!cur) return cur; const n = fn(cur); saveDraft(n, key); return n; });

  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 500); return () => clearInterval(t); }, []);

  // Rest timer finished: ring the bell once.
  useEffect(() => {
    if (draft?.restEnd && now >= draft.restEnd && rang.current !== draft.restEnd) {
      rang.current = draft.restEnd;
      // If the phone was locked, the notification already rang; only ring in-app when we are right on time.
      if (now - draft.restEnd < 3000) { bell(); void haptic("success"); }
      setDraft((d) => ({ ...d, restEnd: null }));
    }
  });

  // Keep the lock-screen notification in step with the rest timer (start, +15s, -15s, skip, pause, finish).
  const restEndMs = draft?.restEnd ?? null;
  useEffect(() => {
    if (edit) return;
    if (restEndMs) void scheduleRestEnd(restEndMs); else void cancelRestEnd();
  }, [restEndMs, edit]);
  useEffect(() => () => { void cancelRestEnd(); }, []);

  // Before iOS asks, explain why we want to send a notification.
  const [askNotify, setAskNotify] = useState(false);

  // Been going for 3 hours? Freeze the timer and ask if you're still working out.
  useEffect(() => {
    if (!edit && draft && !draft.pausedAt && activeMs(draft, now) >= limitOf(draft)) {
      setDraft((d) => ({ ...d, pausedAt: Date.parse(d.startedAt) + (d.pausedMs ?? 0) + limitOf(d), idle: true, restEnd: null }));
    }
  });

  // Keep the screen awake while lifting.
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const ask = async () => { try { lock = await (navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock?.request("screen") ?? null; } catch { /* not allowed */ } };
    ask();
    const vis = () => { if (document.visibilityState === "visible") ask(); };
    document.addEventListener("visibilitychange", vis);
    return () => { document.removeEventListener("visibilitychange", vis); void lock?.release(); };
  }, []);

  // Keeps scrolling while you hold a dragged exercise near the screen edge.
  const dragging = !!drag;
  useEffect(() => {
    if (!dragging) return;
    const t = setInterval(() => calcRef.current(), 50);
    return () => clearInterval(t);
  }, [dragging]);

  useEffect(() => { if (msg) { const t = setTimeout(() => setMsg(""), 2500); return () => clearTimeout(t); } }, [msg]);

  if (!ready || !draft) return <div className="wk"><p className="sub" style={{ padding: 16 }}>Loading…</p></div>;

  const known = [...new Set([...prev.keys(), ...tpl.templates.flatMap((t) => t.exercises.map((x) => x.name))])];
  const stats = draftStats(draft, prev);
  const prIds = prSetIds(draft, prev);
  const elapsed = activeMs(draft, now) / 1000;
  const restLeft = draft.restEnd ? Math.max(0, (draft.restEnd - now) / 1000) : 0;
  const paused = !edit && !!draft.pausedAt;

  const upEx = (ei: number, p: Partial<LEx>) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === ei ? { ...e, ...p } : e)) }));
  const upSet = (ei: number, si: number, p: Partial<LSet>) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === ei ? { ...e, sets: e.sets.map((s, k) => (k === si ? { ...s, ...p } : s)) } : e)) }));
  const moveEx = (ei: number, to: number) => setDraft((d) => { const l = [...d.exercises]; if (to < 0 || to >= l.length) return d; const [x] = l.splice(ei, 1); l.splice(to, 0, x); return { ...d, exercises: l }; });

  function toggle(ei: number, si: number) {
    const ex = draft!.exercises[ei], s = ex.sets[si];
    if (s.done) { upSet(ei, si, { done: false }); return; }
    unlockAudio();
    const p = prev.get(ex.name);
    const pv = p && s.kind !== "drop" && s.kind !== "mini" ? p.sets[Math.min(slotOf(ex, si), p.sets.length - 1)] : undefined;
    const before = [...ex.sets.slice(0, si)].reverse().find((x) => x.done || x.weight || x.reps);
    const weight = s.weight || (pv && pv.weight ? String(pv.weight) : before?.weight ?? "");
    const reps = s.reps || (pv && pv.reps ? String(pv.reps) : before?.reps ?? "");
    const secs = s.secs || (pv && pv.seconds ? String(pv.seconds) : before?.secs ?? "");
    if ((ex.mode === "time" ? num(secs) : num(reps)) <= 0) { setMsg(ex.mode === "time" ? "Enter the time first." : "Enter the reps first."); return; }
    upSet(ei, si, { weight, reps, secs, done: true, at: Date.now() });
    void haptic("tap");
    if (!edit && isNative() && !localStorage.getItem("t4g_notify_asked")) {
      void notifyAllowed().then((st) => { if (st === "prompt") setAskNotify(true); });
    }
    if (!edit && (s.kind === "myo" || s.kind === "mini")) {
      // Myo-reps: a few reps after a 15 second breather, up to 5 mini-sets, until you can't get 3.
      const minis = ex.sets.slice(0, si + 1).filter((x) => x.kind === "mini").length;
      const next = ex.sets[si + 1];
      const goOn = (s.kind === "myo" || num(reps) >= 3) && minis < MYO_MINIS;
      if (goOn) {
        if (!next || next.kind !== "mini") {
          const mini: LSet = { ...blankSet(), kind: "mini", weight, reps: String(s.kind === "myo" ? 4 : Math.max(3, Math.min(5, num(reps)))) };
          setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i === ei ? { ...e, sets: [...e.sets.slice(0, si + 1), mini, ...e.sets.slice(si + 1)] } : e)) }));
        }
        setDraft((d) => ({ ...d, restEnd: Date.now() + MYO_REST * 1000, restLen: MYO_REST }));
        return;
      }
      setMsg(minis >= MYO_MINIS ? "Myo-rep series done. Five mini-sets is the cap." : "Under 3 reps, so the myo-rep series is done.");
    }
    if (!edit && ex.rest > 0) setDraft((d) => ({ ...d, restEnd: Date.now() + ex.rest * 1000, restLen: ex.rest }));
  }

  /** The working set this one follows (the closest earlier set you did that wasn't a warm-up, drop or mini-set). */
  const baseFor = (ex: LEx, si: number) => [...ex.sets.slice(0, si)].reverse().find((x) => x.done && num(x.weight) > 0 && num(x.reps) > 0 && x.kind !== "warmup" && x.kind !== "drop" && x.kind !== "mini");
  /** What a drop or myo-rep set would use for weight, worked out from that working set. */
  const suggestFor = (ex: LEx, si: number, kind: SetKind): number | null => {
    if (ex.mode !== "wr" || isAssisted(ex.name)) return null;
    const last = [...ex.sets.slice(0, si)].reverse().find((x) => x.done && num(x.weight) > 0 && x.kind !== "warmup");
    if (kind === "drop") { const d = last && dropSuggestion(num(last.weight), num(last.reps)); return d ? d.weight : null; }
    if (kind === "myo") { const b = baseFor(ex, si); const m = b && myoPlan(num(b.weight), num(b.reps)); return m ? m.weight : null; }
    return null;
  };
  /** Changes a set's type from the menu. Drop and myo-rep sets get a weight filled in if you haven't typed one. */
  const chooseKind = (ei: number, si: number, kind: SetKind) => {
    const ex = draft!.exercises[ei], s = ex.sets[si];
    const w = !s.done && !s.weight ? suggestFor(ex, si, kind) : null;
    upSet(ei, si, { kind, ...(w ? { weight: String(w) } : {}) });
    setKindMenu(null);
    if (kind === "myo") setMsg("Do 15–30 reps and stop 1–2 short of failure.");
  };

  const addExercise = (name: string) => {
    const p = prev.get(name);
    setDraft((d) => ({ ...d, exercises: [...d.exercises, { id: uid(), name, mode: p?.mode ?? "wr", rest: DEFAULT_REST, note: "", sets: [blankSet(), blankSet(), blankSet()] }] }));
    setAdding(false);
  };
  /** Swap an exercise for another one. Keeps the number of sets and rest time, but starts the numbers fresh. */
  const replaceExercise = (id: string, name: string) => {
    const p = prev.get(name);
    setDraft((d) => ({ ...d, exercises: d.exercises.map((e) => (e.id === id ? { ...e, name, mode: p?.mode ?? e.mode, note: "", sets: e.sets.map((s) => ({ ...blankSet(), kind: s.kind })) } : e)) }));
    setReplacing(null); setMenu(null);
  };

  // ----- Hold and drag to reorder -----
  function dragStart(e: React.PointerEvent<HTMLElement>, id: string) {
    if (e.button > 0 || drag) return;
    const card = cards.current.get(id);
    if (!card || !scroller.current) return;
    const r = card.getBoundingClientRect();
    const st = { id, startY: e.clientY, startScroll: scroller.current.scrollTop, center0: r.top + r.height / 2 + scroller.current.scrollTop, lastY: e.clientY, timer: null as number | null, active: false, pid: e.pointerId, el: e.currentTarget };
    st.timer = window.setTimeout(() => {
      st.active = true;
      try { st.el.setPointerCapture(st.pid); } catch { /* pointer already gone */ }
      try { navigator.vibrate?.(25); } catch { /* not supported */ }
      setDrag({ id, dy: 0, over: draft!.exercises.findIndex((x) => x.id === id) });
    }, 350);
    dragRef.current = st;
  }
  function dragCalc() {
    const st = dragRef.current;
    if (!st || !st.active || !scroller.current || !draft) return;
    const sc = scroller.current;
    if (st.lastY < 110) sc.scrollTop -= 14; else if (st.lastY > window.innerHeight - 150) sc.scrollTop += 14;
    const dy = st.lastY - st.startY + (sc.scrollTop - st.startScroll);
    const centerNow = st.center0 + dy;
    let over = 0;
    for (const ex of draft.exercises) {
      if (ex.id === st.id) continue;
      const el = cards.current.get(ex.id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.top + r.height / 2 + sc.scrollTop < centerNow) over++;
    }
    setDrag({ id: st.id, dy, over });
  }
  function dragMove(e: React.PointerEvent<HTMLElement>) {
    const st = dragRef.current;
    if (!st) return;
    st.lastY = e.clientY;
    if (!st.active) { if (Math.abs(e.clientY - st.startY) > 12 && st.timer) { clearTimeout(st.timer); dragRef.current = null; } return; }
    dragCalc();
  }
  function dragEnd() {
    const st = dragRef.current;
    if (st?.timer) clearTimeout(st.timer);
    dragRef.current = null;
    if (st?.active && drag) {
      const from = draft!.exercises.findIndex((x) => x.id === st.id);
      moveEx(from, drag.over);
    }
    setDrag(null);
  }
calcRef.current = dragCalc;

  async function finish(toLastSet = false) {
    const d = draft!;
    const st = draftStats(d, prev);
    if (st.sets === 0) { setMsg("Check off at least one set first."); setFinishing(false); return; }
    const minutes = savedMinutes(d, Date.now(), toLastSet);
    setSaving(true);
    if (edit) {
      const m = Math.max(1, Math.round(Number(editMin) || d.origMinutes || minutes));
      const err = await saveEdited(d, m);
      setSaving(false);
      if (err) { setMsg(err); return; }
      saveDraft(null, key);
      router.replace("/fitness");
      return;
    }
    if (asTemplate && !d.templateId) {
      await tpl.save({ name: d.name || "Workout", exercises: d.exercises.filter((e) => e.sets.some((s) => s.done)).map((e) => ({ name: e.name, mode: e.mode, rest: e.rest, sets: Math.max(1, e.sets.filter((s) => s.done && s.kind !== "warmup").length) })) });
    }
    const summary = summarize(d, minutes, prev, hist.workouts);
    const status = await saveFinished(d, minutes);
    saveDraft(null);
    setSaving(false);
    setFinishing(false);
    setDone({ status, summary });
  }

  if (done) {
    return <div className="wk" ref={scroller}><WorkoutSummary s={done.summary} status={done.status} onDone={() => router.replace("/fitness")} /></div>;
  }

  const others = draft.exercises.filter((e) => e.id !== drag?.id);
  const dropBefore = drag && drag.over < others.length ? others[drag.over].id : null;
  const dropAfter = drag && drag.over >= others.length ? others[others.length - 1]?.id ?? null : null;

  return (
    <div className="wk" ref={scroller}>
      <div className="wk-head">
        {edit
          ? <button onClick={() => { saveDraft(null, key); router.replace("/fitness"); }}>Cancel</button>
          : <button onClick={() => router.push("/fitness")} aria-label="Minimize workout">‹ Back</button>}
        {edit ? <div className="row-sub">Editing</div> : <div className="wk-clock" aria-label="Workout time" style={paused ? { opacity: 0.6 } : undefined}>{clock(elapsed)}</div>}
        <div className="row" style={{ gap: 6 }}>
          {!edit && <button onClick={() => setDraft((d) => ({ ...d, pausedAt: Date.now(), idle: false, restEnd: null }))}>Pause</button>}
          <button className="primary" onClick={() => (edit ? finish() : setFinishing(true))} disabled={saving}>{edit ? (saving ? "Saving…" : "Save") : "Finish"}</button>
        </div>
      </div>
      <div className="wk-body">
        <input className="wk-title" value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Workout name" aria-label="Workout name" />
        {edit
          ? <label className="row-sub row" style={{ gap: 8, margin: "0 0 10px" }}>Duration (min) <input inputMode="numeric" value={editMin} onChange={(e) => setEditMin(e.target.value)} style={{ width: 80, margin: 0 }} /></label>
          : <p className="row-sub" style={{ margin: "0 0 10px" }}>{stats.sets} sets · {fmtNum(stats.volume)} lb{stats.prs ? ` · ${stats.prs} PR` : ""}</p>}

        {draft.exercises.map((ex, ei) => {
          const p = prev.get(ex.name);
          let n = 0;
          const dragging = drag?.id === ex.id;
          return (
            <div
              key={ex.id}
              ref={(el) => { if (el) cards.current.set(ex.id, el); else cards.current.delete(ex.id); }}
              className={`card wk-ex ${dragging ? "wk-dragging" : ""} ${dropBefore === ex.id ? "wk-drop-before" : ""} ${dropAfter === ex.id ? "wk-drop-after" : ""}`}
              style={dragging ? { transform: `translateY(${drag!.dy}px)` } : undefined}
            >
              <div className="row spread" style={{ gap: 8 }}>
                <div className="wk-handle" title="Hold and drag to reorder"
                  onPointerDown={(e) => dragStart(e, ex.id)} onPointerMove={dragMove} onPointerUp={dragEnd} onPointerCancel={dragEnd}>
                  <div className="row-title" style={{ color: "var(--accent)" }}>{ex.name}</div>
                </div>
                <button onClick={() => setMenu(menu === ex.id ? null : ex.id)} aria-label={`Options for ${ex.name}`}>⋯</button>
              </div>
              {ex.note && menu !== ex.id && <div className="row-sub">{ex.note}</div>}
              {menu === ex.id && (
                <div className="wk-menu">
                  <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
                    <button onClick={() => setReplacing(ex.id)}>Replace exercise</button>
                    <button onClick={() => moveEx(ei, ei - 1)} disabled={ei === 0} aria-label="Move up">↑</button>
                    <button onClick={() => moveEx(ei, ei + 1)} disabled={ei === draft.exercises.length - 1} aria-label="Move down">↓</button>
                  </div>
                  <label className="row-sub">Tracking <select value={ex.mode} onChange={(e) => upEx(ei, { mode: e.target.value as Mode })} style={{ width: "auto", margin: "0 0 0 6px" }}>
                    {(Object.keys(MODE_LABEL) as Mode[]).map((m) => <option key={m} value={m}>{MODE_LABEL[m]}</option>)}</select></label>
                  {!edit && <label className="row-sub">Rest timer <select value={ex.rest} onChange={(e) => upEx(ei, { rest: Number(e.target.value) })} style={{ width: "auto", margin: "0 0 0 6px" }}>
                    {REST_OPTIONS.map((r) => <option key={r} value={r}>{restText(r)}</option>)}</select></label>}
                  <textarea rows={2} value={ex.note} onChange={(e) => upEx(ei, { note: e.target.value })} placeholder="Notes (seat height, cues…)" aria-label="Exercise notes" style={{ margin: 0 }} />
                  <button className="link" style={{ color: "var(--bad)" }} onClick={() => { if (window.confirm(`Remove ${ex.name}?`)) { setDraft((d) => ({ ...d, exercises: d.exercises.filter((_, i) => i !== ei) })); setMenu(null); } }}>Remove exercise</button>
                </div>
              )}
              <div className="wk-grid wk-labels">
                <span>SET</span><span>PREVIOUS</span>{ex.mode === "wr" && <span>{isAssisted(ex.name) ? "ASSIST" : "LB"}</span>}<span style={ex.mode === "wr" ? undefined : { gridColumn: "3 / 5" }}>{ex.mode === "time" ? "SEC" : "REPS"}</span><span />
              </div>
              {ex.sets.map((s, si) => {
                if (s.kind === "normal") n++;
                const extra = s.kind === "drop" || s.kind === "mini" || s.kind === "myo";
                const pv = p && !extra ? p.sets[Math.min(slotOf(ex, si), p.sets.length - 1)] : undefined;
                const miniNo = ex.sets.slice(0, si + 1).filter((x) => x.kind === "mini").length;
                const pvText = s.kind === "myo" ? "15–30" : s.kind === "mini" ? `mini ${miniNo}/${MYO_MINIS}` : s.kind === "drop" ? "drop" : !pv ? "–" : ex.mode === "time" ? `${pv.seconds}s` : ex.mode === "bw" ? `${pv.reps}` : `${pv.weight}×${pv.reps}`;
                return (
                  <div key={s.id} className={`wk-grid wk-set ${s.done ? "done" : ""}`}>
                    <button className="wk-kind" aria-label={`Set ${si + 1}, ${KIND_LABEL[s.kind]}. Tap to change type`}
                      onClick={() => setKindMenu({ ei, si })}>{KIND_CHAR[s.kind] || n}</button>
                    <button className="wk-prev" onClick={() => pv && upSet(ei, si, { weight: pv.weight ? String(pv.weight) : s.weight, reps: pv.reps ? String(pv.reps) : s.reps, secs: pv.seconds ? String(pv.seconds) : s.secs })}>{pvText}</button>
                    {ex.mode === "wr" ? <input inputMode="decimal" value={s.weight} placeholder={pv && pv.weight ? String(pv.weight) : ""} onChange={(e) => upSet(ei, si, { weight: e.target.value })} aria-label={isAssisted(ex.name) ? "Assistance in pounds" : "Weight in pounds"} /> : null}
                    {ex.mode === "time"
                      ? <input style={{ gridColumn: "3 / 5" }} inputMode="numeric" value={s.secs} placeholder={pv && pv.seconds ? String(pv.seconds) : ""} onChange={(e) => upSet(ei, si, { secs: e.target.value })} aria-label="Seconds" />
                      : <input style={ex.mode === "wr" ? undefined : { gridColumn: "3 / 5" }} inputMode="numeric" value={s.reps} placeholder={pv && pv.reps ? String(pv.reps) : ""} onChange={(e) => upSet(ei, si, { reps: e.target.value })} aria-label="Reps" />}
                    <button className={`wk-check ${s.done ? "on" : ""}`} onClick={() => toggle(ei, si)} aria-label={s.done ? "Undo set" : "Complete set"}>{s.done ? "✓" : ""}</button>
                    {prIds.has(s.id) && <span className="wk-pr">PR</span>}
                  </div>
                );
              })}
              <div className="row" style={{ gap: 8, marginTop: 8 }}>
                <button style={{ flex: 1 }} onClick={() => upEx(ei, { sets: [...ex.sets, blankSet()] })}>+ Add set</button>
                {ex.sets.length > 1 && <button onClick={() => upEx(ei, { sets: ex.sets.slice(0, -1) })} aria-label="Remove last set">− Set</button>}
              </div>
            </div>
          );
        })}

        <button className="primary" style={{ width: "100%", marginTop: 6 }} onClick={() => setAdding(true)}>+ Add exercise</button>
        {!edit && (
          <div style={{ textAlign: "center", marginTop: 14 }}>
            <button className="link" style={{ color: "var(--bad)" }} onClick={() => { if (window.confirm("Throw away this workout?")) { saveDraft(null); router.replace("/fitness"); } }}>Discard workout</button>
          </div>
        )}
        <div style={{ height: 120 }} />
      </div>

      {kindMenu && (() => {
        const ex = draft.exercises[kindMenu.ei], s = ex?.sets[kindMenu.si];
        if (!ex || !s) return null;
        const opts: { k: SetKind; title: string; sub: string }[] = [
          { k: "normal", title: "Normal set", sub: "A regular working set" },
          { k: "warmup", title: "Warm-up", sub: "Kept out of volume and PRs" },
          { k: "drop", title: "Drop set", sub: suggestFor(ex, kindMenu.si, "drop") ? `About ${suggestFor(ex, kindMenu.si, "drop")} lb, 20–25% lighter, no rest` : "Lighter weight, right after your last set" },
          { k: "myo", title: "Myo-reps", sub: suggestFor(ex, kindMenu.si, "myo") ? `Activation set about ${suggestFor(ex, kindMenu.si, "myo")} lb for 15–30 reps, then 5 short mini-sets` : "15–30 reps, then short mini-sets" },
          { k: "failure", title: "Failure", sub: "Taken to failure" },
        ];
        return (
          <div className="sheet-back" style={{ zIndex: 120 }} onClick={() => setKindMenu(null)}>
            <div className="sheet" role="dialog" aria-modal="true" aria-label="Set type" onClick={(e) => e.stopPropagation()}>
              <div className="row spread"><h2 style={{ margin: 0 }}>Set {kindMenu.si + 1} type</h2><button onClick={() => setKindMenu(null)} aria-label="Close">✕</button></div>
              <div className="wk-kinds">
                {opts.map((o) => (
                  <button key={o.k} className={`wk-kindopt${s.kind === o.k ? " on" : ""}`} onClick={() => chooseKind(kindMenu.ei, kindMenu.si, o.k)}>
                    <span className="wk-kindchar">{KIND_CHAR[o.k] || "1"}</span>
                    <span style={{ flex: 1, textAlign: "left" }}><span className="row-title">{o.title}</span><br /><span className="row-sub">{o.sub}</span></span>
                    {s.kind === o.k && <span aria-hidden>✓</span>}
                  </button>
                ))}
              </div>
              {isHeavyCompound(ex.name) && <p className="row-sub" style={{ margin: "8px 0 0" }}>Heavy barbell lift: drop sets and myo-reps work best on machines, cables and isolation moves.</p>}
            </div>
          </div>
        );
      })()}

      {msg && <div className="wk-toast">{msg}</div>}

      {askNotify && (
        <div className="card" style={{ position: "fixed", left: 12, right: 12, bottom: 96, zIndex: 50 }}>
          <b>Get a ring when rest is over?</b>
          <p className="row-sub">Time4Gains can send one notification with a bell when your rest timer ends, even if your screen is locked. That is all it will notify you about.</p>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="primary" onClick={() => { localStorage.setItem("t4g_notify_asked", "1"); setAskNotify(false); void ensureNotifyPermission().then(() => { if (draft?.restEnd) void scheduleRestEnd(draft.restEnd); }); }}>Turn on</button>
            <button onClick={() => { localStorage.setItem("t4g_notify_asked", "1"); setAskNotify(false); }}>Not now</button>
          </div>
        </div>
      )}
      {!edit && draft.restEnd && !paused && (
        <div className="wk-rest">
          <div className="wk-rest-bar" style={{ width: `${Math.min(100, (restLeft / Math.max(1, draft.restLen)) * 100)}%` }} />
          <div className="row spread" style={{ position: "relative", gap: 8 }}>
            <button onClick={() => setDraft((d) => ({ ...d, restEnd: Math.max(Date.now() + 1000, (d.restEnd ?? 0) - 15000) }))}>−15s</button>
            <div className="wk-rest-time">{fmtClock(Math.ceil(restLeft))}</div>
            <button onClick={() => setDraft((d) => ({ ...d, restEnd: (d.restEnd ?? Date.now()) + 15000, restLen: d.restLen + 15 }))}>+15s</button>
            <button className="primary" onClick={() => setDraft((d) => ({ ...d, restEnd: null }))}>Skip</button>
          </div>
        </div>
      )}

      {(adding || replacing) && (
        <ExercisePicker known={known.length ? known : BUILTIN_EXERCISES} onClose={() => { setAdding(false); setReplacing(null); }}
          onPick={(name) => (replacing ? replaceExercise(replacing, name) : addExercise(name))} />
      )}

      {paused && !draft.idle && (
        <div className="wk-pause">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Workout paused</h2>
            <p className="row-sub">The timer is stopped. Come back whenever you&apos;re ready, your sets are saved on this phone.</p>
            <div className="row" style={{ gap: 8, justifyContent: "center" }}>
              <button className="primary" onClick={() => setDraft((d) => ({ ...d, pausedMs: (d.pausedMs ?? 0) + (Date.now() - (d.pausedAt ?? Date.now())), pausedAt: null }))}>Resume</button>
              <button onClick={() => router.push("/fitness")}>Leave it paused</button>
            </div>
          </div>
        </div>
      )}

      {paused && draft.idle && (
        <div className="wk-pause">
          <div className="card">
            <h2 style={{ marginTop: 0 }}>Still working out?</h2>
            <p className="row-sub">This workout hit {Math.round(limitOf(draft) / 3600000)} hours, so I stopped the timer. If you forgot to end it, finish it now and it will be saved up to your last checked set.</p>
            <div className="row" style={{ gap: 8, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="primary" onClick={() => setDraft((d) => ({ ...d, pausedAt: null, idle: false, limitMs: limitOf(d) + 3600000 }))}>Yes, keep going</button>
              <button onClick={() => finish(true)} disabled={saving}>No, finish it</button>
            </div>
            <div style={{ marginTop: 10 }}><button className="link" style={{ color: "var(--bad)" }} onClick={() => { if (window.confirm("Throw away this workout?")) { saveDraft(null); router.replace("/fitness"); } }}>Discard it</button></div>
          </div>
        </div>
      )}

      {finishing && (
        <div className="sheet-back" style={{ zIndex: 120 }} onClick={() => setFinishing(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Finish workout">
            <h2 style={{ marginTop: 0 }}>Finish workout?</h2>
            <p className="row-sub">{stats.sets} sets done · {fmtNum(stats.volume)} lb · {savedMinutes(draft, now)} min{stats.prs ? ` · ${stats.prs} PR` : ""}</p>
            {draft.exercises.some((e) => e.sets.some((s) => !s.done)) && <p className="row-sub">Sets you didn&apos;t check off won&apos;t be saved.</p>}
            {!draft.templateId && (
              <label className="row" style={{ gap: 8, margin: "8px 0" }}>
                <input type="checkbox" checked={asTemplate} onChange={(e) => setAsTemplate(e.target.checked)} style={{ width: "auto", margin: 0 }} />
                <span>Save as a template</span>
              </label>
            )}
            <div className="row" style={{ gap: 8 }}>
              <button className="primary" onClick={() => finish()} disabled={saving}>{saving ? "Saving…" : "Save workout"}</button>
              <button onClick={() => setFinishing(false)}>Keep going</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
