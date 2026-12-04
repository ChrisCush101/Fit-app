"use client";

import { supabase } from "./supabase";
import { dayOf, e1rm, groupOf, isAssisted, strengthScore, type Workout } from "./fitnessStats";
import type { SetRow } from "./strongCsv";

export type SetKind = "normal" | "warmup" | "drop" | "failure" | "myo" | "mini";
export type Mode = "wr" | "bw" | "time";
export type LSet = { id: string; kind: SetKind; weight: string; reps: string; secs: string; done: boolean; pr?: boolean; at?: number };
export type LEx = { id: string; name: string; mode: Mode; rest: number; note: string; sets: LSet[] };
export type Draft = {
  startedAt: string; name: string; exercises: LEx[]; restEnd: number | null; restLen: number; templateId: string | null;
  pausedAt?: number | null; pausedMs?: number; limitMs?: number; idle?: boolean; // pause + the "still working out?" check
  editing?: string | null; origMinutes?: number | null; // set when editing a saved workout
};
export const IDLE_LIMIT_MS = 3 * 3600 * 1000;
/** Time actually spent working out: excludes paused time, and stops counting while paused. */
export const activeMs = (d: Draft, now: number) => Math.max(0, (d.pausedAt ?? now) - Date.parse(d.startedAt) - (d.pausedMs ?? 0));
export const limitOf = (d: Draft) => d.limitMs ?? IDLE_LIMIT_MS;
/** Minutes to save for a workout. Ending after a "still working out?" check counts up to your last checked set. */
export function savedMinutes(d: Draft, now: number, toLastSet = false): number {
  let ms = activeMs(d, now);
  if (toLastSet) {
    const last = Math.max(0, ...d.exercises.flatMap((e) => e.sets.filter((s) => s.done && s.at).map((s) => s.at as number)));
    if (last) ms = Math.min(ms, Math.max(0, last - Date.parse(d.startedAt) - (d.pausedMs ?? 0)));
  }
  return Math.max(1, Math.round(ms / 60000));
}
export type TplItem = { name: string; mode: Mode; sets: number; rest: number };
export type Template = { id: string; name: string; exercises: TplItem[] };

export const DEFAULT_REST = 90;
export const REST_OPTIONS = [0, 30, 45, 60, 90, 120, 150, 180, 240, 300];
export const MODE_LABEL: Record<Mode, string> = { wr: "Weight & reps", bw: "Bodyweight reps", time: "Time" };
export const KIND_LABEL: Record<SetKind, string> = { normal: "Normal", warmup: "Warm-up", drop: "Drop set", failure: "Failure", myo: "Myo-rep activation", mini: "Myo mini-set" };

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-3);
export const blankSet = (): LSet => ({ id: uid(), kind: "normal", weight: "", reps: "", secs: "", done: false });
export const fmtClock = (s: number) => `${Math.floor(s / 60)}:${String(Math.max(0, Math.floor(s % 60))).padStart(2, "0")}`;
export const clock0 = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export const num = (v: string) => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };

// ----- Draft (the workout in progress lives on this device, so it works with no signal) -----
const DRAFT_KEY = "fit_workout_draft_v1";
export const EDIT_KEY = "fit_workout_edit_v1";
export function loadDraft(key = DRAFT_KEY): Draft | null {
  try {
    const r = localStorage.getItem(key);
    if (!r) return null;
    const d = JSON.parse(r) as Draft;
    return { ...d, pausedAt: d.pausedAt ?? null, pausedMs: d.pausedMs ?? 0, limitMs: d.limitMs ?? IDLE_LIMIT_MS, idle: d.idle ?? false, editing: d.editing ?? null };
  } catch { return null; }
}
export function saveDraft(d: Draft | null, key = DRAFT_KEY) {
  try { if (d) localStorage.setItem(key, JSON.stringify(d)); else localStorage.removeItem(key); } catch { /* storage unavailable */ }
}

export function newDraft(name: string, items: TplItem[], templateId: string | null): Draft {
  return {
    startedAt: new Date().toISOString(), name, restEnd: null, restLen: 0, templateId, pausedAt: null, pausedMs: 0, limitMs: IDLE_LIMIT_MS, idle: false, editing: null,
    exercises: items.map((t) => ({ id: uid(), name: t.name, mode: t.mode, rest: t.rest, note: "", sets: Array.from({ length: Math.max(1, t.sets) }, blankSet) })),
  };
}

// ----- History lookups (previous numbers, PRs, tracking type) -----
export type Prev = { mode: Mode; sets: { weight: number; reps: number; seconds: number }[]; best1rm: number; rest: number };
export function prevMap(workouts: Workout[]): Map<string, Prev> {
  const m = new Map<string, Prev>();
  for (const w of workouts) {
    const byEx = new Map<string, Workout["sets"]>();
    for (const s of w.sets) { const l = byEx.get(s.exercise) ?? []; l.push(s); byEx.set(s.exercise, l); }
    for (const [name, all] of byEx) {
      const main = all.filter((s) => s.set_type !== "drop" && s.set_type !== "mini");
      const sets = main.length ? main : all;
      const best = Math.max(0, ...sets.map((s) => strengthScore(name, s.weight, s.reps)));
      const cur = m.get(name);
      if (cur) { cur.best1rm = Math.max(cur.best1rm, best); continue; }
      const timed = sets.every((s) => (s.seconds ?? 0) > 0 && s.reps === 0);
      const bw = sets.every((s) => s.weight === 0 && s.reps > 0);
      m.set(name, { mode: timed ? "time" : bw ? "bw" : "wr", sets: sets.map((s) => ({ weight: s.weight, reps: s.reps, seconds: s.seconds ?? 0 })), best1rm: best, rest: DEFAULT_REST });
    }
  }
  return m;
}

/** The one set per exercise that beat your best estimated max from past workouts (never flags your very first time doing a lift). */
export function prSetIds(d: Draft, prev: Map<string, Prev>): Set<string> {
  const out = new Set<string>();
  for (const e of d.exercises) {
    const p = prev.get(e.name);
    if (!p || e.mode !== "wr") continue;
    let best = p.best1rm, id = "";
    for (const s of e.sets) {
      if (!s.done || s.kind === "warmup") continue;
      const v = strengthScore(e.name, num(s.weight), num(s.reps));
      if (v > best) { best = v; id = s.id; }
    }
    if (id) out.add(id);
  }
  return out;
}

export function draftStats(d: Draft, prev: Map<string, Prev>) {
  let sets = 0, volume = 0;
  for (const e of d.exercises) for (const s of e.sets) {
    if (!s.done) continue;
    sets++;
    if (s.kind !== "warmup" && !isAssisted(e.name)) volume += num(s.weight) * num(s.reps);
  }
  return { sets, volume, prs: prSetIds(d, prev).size };
}

export function draftRows(d: Draft, mins: number): SetRow[] {
  const rows: (SetRow & { set_type: SetKind })[] = [];
  for (const e of d.exercises) {
    let order = 0;
    for (const s of e.sets) {
      order++;
      if (!s.done) continue;
      rows.push({
        performed_at: d.startedAt, workout_name: d.name || "Workout", duration_min: mins, exercise: e.name, set_order: order,
        weight: e.mode === "wr" ? num(s.weight) : 0, reps: e.mode === "time" ? 0 : num(s.reps), distance: null, seconds: e.mode === "time" ? num(s.secs) : null,
        rpe: null, notes: order === 1 && e.note.trim() ? e.note.trim() : null, set_type: s.kind,
      });
    }
  }
  return rows;
}

// ----- Saving (queued on the phone until it uploads) -----
type Pending = { startedAt: string; name: string; rows: SetRow[] };
const PENDING_KEY = "fit_workout_pending_v1";
const readPending = (): Pending[] => { try { return JSON.parse(localStorage.getItem(PENDING_KEY) ?? "[]") as Pending[]; } catch { return []; } };
const writePending = (p: Pending[]) => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* storage unavailable */ } };
export const pendingCount = () => readPending().length;

async function upload(rows: SetRow[]): Promise<string | null> {
  for (let i = 0; i < rows.length; i += 500) {
    const { error } = await supabase.from("workout_sets").upsert(rows.slice(i, i + 500), { onConflict: "user_id,performed_at,exercise,set_order,weight,reps", ignoreDuplicates: true });
    if (error) return /set_type/.test(error.message) ? "The database isn't set up yet. Run the Time4Gains SQL in Supabase first." : error.message;
  }
  return null;
}

let flushing = false;
/** Uploads any finished workouts still waiting on this phone. Returns how many went up. */
export async function flushPending(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let n = 0;
  try {
    for (const p of readPending()) {
      const err = await upload(p.rows);
      if (err) break;
      writePending(readPending().filter((x) => x.startedAt !== p.startedAt));
      n++;
    }
  } finally { flushing = false; }
  return n;
}

/** Saves a finished workout. Resolves "synced" if it reached the database, otherwise "queued" (it will retry). */
export async function saveFinished(d: Draft, minutes: number): Promise<"synced" | "queued"> {
  const rows = draftRows(d, minutes);
  writePending([...readPending().filter((x) => x.startedAt !== d.startedAt), { startedAt: d.startedAt, name: d.name || "Workout", rows }]);
  return (await flushPending()) > 0 ? "synced" : "queued";
}

// ----- Bell -----
let actx: AudioContext | null = null;
export function unlockAudio() {
  try {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    actx ??= new C();
    if (actx.state === "suspended") void actx.resume();
  } catch { /* audio unavailable */ }
}
export function bell() {
  unlockAudio();
  try { navigator.vibrate?.([200, 100, 200]); } catch { /* not supported */ }
  if (!actx) return;
  const t0 = actx.currentTime;
  [[880, 0], [1318, 0.16], [1760, 0.32]].forEach(([f, dt]) => {
    const o = actx!.createOscillator(), g = actx!.createGain();
    o.type = "sine"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + dt);
    g.gain.exponentialRampToValueAtTime(0.5, t0 + dt + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 1.4);
    o.connect(g); g.connect(actx!.destination);
    o.start(t0 + dt); o.stop(t0 + dt + 1.5);
  });
}

// ----- Exercise library -----
export const BUILTIN_EXERCISES = [
  "Bench Press (Barbell)", "Incline Bench Press (Barbell)", "Decline Bench Press (Barbell)", "Bench Press (Dumbbell)", "Incline Bench Press (Dumbbell)", "Chest Press (Machine)", "Chest Fly (Dumbbell)", "Chest Fly (Cable)", "Pec Deck (Machine)", "Push Up", "Dip", "Chest Dip",
  "Deadlift (Barbell)", "Romanian Deadlift (Barbell)", "Romanian Deadlift (Dumbbell)", "Bent Over Row (Barbell)", "One Arm Row (Dumbbell)", "Seated Row (Cable)", "T Bar Row", "Lat Pulldown (Cable)", "Pull Up", "Chin Up", "Assisted Pull Up (Machine)", "Assisted Chin Up (Machine)", "Assisted Dip (Machine)", "Face Pull (Cable)", "Shrug (Barbell)", "Shrug (Dumbbell)", "Back Extension",
  "Overhead Press (Barbell)", "Overhead Press (Dumbbell)", "Seated Shoulder Press (Dumbbell)", "Shoulder Press (Machine)", "Arnold Press (Dumbbell)", "Lateral Raise (Dumbbell)", "Lateral Raise (Cable)", "Front Raise (Dumbbell)", "Rear Delt Fly (Dumbbell)", "Reverse Fly (Machine)",
  "Bicep Curl (Barbell)", "Bicep Curl (Dumbbell)", "Hammer Curl (Dumbbell)", "Preacher Curl (Barbell)", "Preacher Curl (Dumbbell)", "Incline Curl (Dumbbell)", "Bicep Curl (Cable)",
  "Triceps Pushdown (Cable)", "Triceps Extension (Cable)", "Skullcrusher (Barbell)", "Overhead Triceps Extension (Dumbbell)", "Close Grip Bench Press (Barbell)", "Triceps Dip",
  "Squat (Barbell)", "Front Squat (Barbell)", "Goblet Squat (Dumbbell)", "Hack Squat (Machine)", "Leg Press", "Bulgarian Split Squat (Dumbbell)", "Lunge (Dumbbell)", "Walking Lunge (Dumbbell)", "Step Up (Dumbbell)", "Leg Extension (Machine)", "Leg Curl (Machine)", "Seated Leg Curl (Machine)", "Hip Thrust (Barbell)", "Glute Bridge", "Hip Abduction (Machine)", "Hip Adduction (Machine)",
  "Calf Raise", "Standing Calf Raise (Machine)", "Seated Calf Raise (Machine)",
  "Plank", "Crunch", "Cable Crunch", "Hanging Leg Raise", "Leg Raise", "Ab Wheel", "Russian Twist", "Sit Up",
  "Running", "Treadmill", "Cycling", "Rowing Machine", "Stair Climber", "Jump Rope", "Farmer's Walk",
];

// ----- Editing and deleting saved workouts -----
type RawRow = Record<string, unknown>;
const stamp = (r: RawRow) => String(r.performed_at);

/** Loads a saved workout (including warm-ups) into an editable draft. */
export async function draftFromSaved(at: string): Promise<Draft | null> {
  const { data, error } = await supabase.from("workout_sets").select("*").eq("performed_at", at).order("set_order");
  if (error || !data || data.length === 0) return null;
  const rows = data as unknown as RawRow[];
  const order: string[] = [];
  for (const r of rows) if (!order.includes(String(r.exercise))) order.push(String(r.exercise));
  const exercises: LEx[] = order.map((name) => {
    const rs = rows.filter((r) => String(r.exercise) === name).sort((a, b) => Number(a.set_order) - Number(b.set_order));
    const timed = rs.every((r) => Number(r.seconds ?? 0) > 0 && Number(r.reps ?? 0) === 0);
    const bw = rs.every((r) => Number(r.weight ?? 0) === 0 && Number(r.reps ?? 0) > 0);
    return {
      id: uid(), name, mode: timed ? "time" : bw ? "bw" : "wr", rest: DEFAULT_REST, note: String(rs.find((r) => r.notes)?.notes ?? ""),
      sets: rs.map((r) => ({ id: uid(), kind: (["warmup", "drop", "failure", "myo", "mini"].includes(String(r.set_type)) ? String(r.set_type) : "normal") as SetKind, weight: Number(r.weight) ? String(Number(r.weight)) : "", reps: Number(r.reps) ? String(Number(r.reps)) : "", secs: Number(r.seconds) ? String(Number(r.seconds)) : "", done: true })),
    };
  });
  return {
    startedAt: new Date(stamp(rows[0])).toISOString(), name: String(rows[0].workout_name ?? "Workout"), exercises, restEnd: null, restLen: 0, templateId: null,
    pausedAt: null, pausedMs: 0, limitMs: IDLE_LIMIT_MS, idle: false, editing: stamp(rows[0]), origMinutes: rows[0].duration_min == null ? null : Number(rows[0].duration_min),
  };
}

/** Replaces a saved workout's sets with the edited ones. Puts the old ones back if the new ones fail to save. */
export async function saveEdited(d: Draft, minutes: number): Promise<string | null> {
  const at = d.editing;
  if (!at) return "Nothing to save.";
  const old = await supabase.from("workout_sets").select("*").eq("performed_at", at);
  if (old.error) return old.error.message;
  const backup = ((old.data ?? []) as unknown as RawRow[]).map((r) => { const c = { ...r }; delete c.id; delete c.created_at; delete c.user_id; return c; });
  const del = await supabase.from("workout_sets").delete().eq("performed_at", at);
  if (del.error) return del.error.message;
  const rows = draftRows({ ...d, startedAt: new Date(at).toISOString() }, minutes);
  const err = await upload(rows);
  if (err) { await supabase.from("workout_sets").insert(backup); return err; }
  return null;
}

export async function deleteSaved(at: string): Promise<string | null> {
  const { error } = await supabase.from("workout_sets").delete().eq("performed_at", at);
  if (error) return error.message;
  return null;
}

// ----- The Victory screen -----
export type Summary = {
  name: string; day: string; minutes: number; volume: number; sets: number; reps: number; prs: { exercise: string; e1rm: number; assist?: number }[];
  exercises: { name: string; sets: string[]; best: string; pr: boolean }[]; groups: [string, number][]; vsLast: { name: string; pct: number } | null;
};
const fw = (v: number) => (Math.round(v * 10) / 10).toString();
export function summarize(d: Draft, minutes: number, prev: Map<string, Prev>, workouts: Workout[]): Summary {
  const prIds = prSetIds(d, prev);
  const groups = new Map<string, number>();
  const exercises: Summary["exercises"] = [];
  const prs: Summary["prs"] = [];
  let volume = 0, sets = 0, reps = 0;
  for (const e of d.exercises) {
    const done = e.sets.filter((s) => s.done);
    if (done.length === 0) continue;
    const txt = (s: LSet) => (e.mode === "time" ? `${num(s.secs)}s` : e.mode === "bw" ? `${num(s.reps)} reps` : `${fw(num(s.weight))} × ${num(s.reps)}`);
    let best = done[0], bv = -1;
    for (const s of done) { if (s.kind === "warmup") continue; const v = e.mode === "wr" ? strengthScore(e.name, num(s.weight), num(s.reps)) || num(s.weight) : e.mode === "time" ? num(s.secs) : num(s.reps); if (v > bv) { bv = v; best = s; } }
    const pr = done.find((s) => prIds.has(s.id));
    if (pr) prs.push({ exercise: e.name, e1rm: Math.round(e1rm(num(pr.weight), num(pr.reps))), ...(isAssisted(e.name) ? { assist: num(pr.weight) } : {}) });
    exercises.push({ name: e.name, sets: done.map((s) => `${s.kind === "warmup" ? "W " : s.kind === "drop" ? "D " : s.kind === "failure" ? "F " : s.kind === "myo" ? "M " : s.kind === "mini" ? "m " : ""}${txt(s)}`), best: txt(best), pr: !!pr });
    for (const s of done) {
      sets++;
      if (s.kind === "warmup") continue;
      if (!isAssisted(e.name)) volume += num(s.weight) * num(s.reps);
      reps += num(s.reps);
      if (s.kind === "drop" || s.kind === "mini") continue; // a drop or myo series counts as one hard set
      const g = groupOf(e.name); groups.set(g, (groups.get(g) ?? 0) + 1);
    }
  }
  const same = workouts.find((w) => w.name.trim().toLowerCase() === (d.name || "").trim().toLowerCase() && w.volume > 0 && w.at !== d.editing);
  return {
    name: d.name || "Workout", day: dayOf(d.startedAt), minutes, volume, sets, reps, prs, exercises,
    groups: [...groups.entries()].sort((a, b) => b[1] - a[1]),
    vsLast: same && volume > 0 ? { name: same.name, pct: Math.round(((volume - same.volume) / same.volume) * 100) } : null,
  };
}

// ----- Drop sets and myo-reps: weights worked out from the set you just did -----
/** Rounds a load to something you can build: 5 lb steps from 50 lb up, 2.5 lb below. */
export const roundLoad = (w: number) => { const step = w >= 50 ? 5 : 2.5; return Math.max(step, Math.round(w / step) * step); };
export const MAX_DROPS = 3;
export const MYO_MINIS = 5;
export const MYO_REST = 15; // seconds between mini-sets (classic protocol: 5-15s)
/** The next drop: about 20% lighter, 25% when the set was heavy (6 reps or fewer), so you land back in a growth range. */
export function dropSuggestion(weight: number, reps: number) {
  if (weight <= 0) return null;
  const pct = reps > 0 && reps <= 6 ? 0.25 : 0.2;
  const next = roundLoad(weight * (1 - pct));
  return next < weight ? { weight: next, pct: Math.round(pct * 100) } : null;
}
/** Myo-rep activation set: about 40% of your estimated max (intermediate lifters), for 15-30 reps, stopping 1-2 short of failure. */
export function myoPlan(weight: number, reps: number) {
  const max = e1rm(weight, reps);
  if (!(max > 0)) return null;
  return { weight: roundLoad(max * 0.4), reps: "15–30" };
}
/** Big barbell lifts are poor fits for myo-reps and drop sets (form breaks down while tired). */
export const isHeavyCompound = (name: string) => /squat|deadlift|bench press|overhead press|military|barbell row|clean|snatch/i.test(name) && !/machine|smith|leg press|hack/i.test(name);
