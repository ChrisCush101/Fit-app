import { addDays } from "./dates";
import type { SetRow } from "./strongCsv";

export type WSet = SetRow & { id?: string; set_type?: string };
export type Workout = { key: string; day: string; at: string; name: string; duration: number | null; sets: WSet[]; volume: number; exercises: string[] };

const pad = (n: number) => String(n).padStart(2, "0");
export const dayOf = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
export const weekStartOf = (day: string) => addDays(day, -((new Date(day + "T00:00:00").getDay() + 6) % 7));

/** Epley estimate of a one-rep max. Only trusted for 1 to 12 reps. */
export const e1rm = (w: number, r: number) => (w > 0 && r >= 1 && r <= 12 ? (r === 1 ? w : w * (1 + r / 30)) : 0);

/** Assisted lifts (assisted pull-ups, dips): the weight is the help you get, so LESS is stronger. */
export const isAssisted = (name: string) => /assist/i.test(name);
/** One number where higher always means stronger. Normal lifts: estimated max. Assisted lifts: less assistance wins, reps break ties. */
export const strengthScore = (name: string, w: number, r: number) =>
  isAssisted(name) ? (w > 0 && r >= 1 ? Math.max(0, 1000 - w) + Math.min(r, 50) / 100 : 0) : e1rm(w, r);

export function toWorkouts(sets: WSet[]): Workout[] {
  const m = new Map<string, Workout>();
  for (const s of sets) {
    if (s.set_type === "warmup") continue; // warm-ups are logged but kept out of volume and PRs
    const key = s.performed_at;
    let w = m.get(key);
    if (!w) { w = { key, day: dayOf(s.performed_at), at: s.performed_at, name: s.workout_name, duration: s.duration_min, sets: [], volume: 0, exercises: [] }; m.set(key, w); }
    w.sets.push(s);
    if (!isAssisted(s.exercise)) w.volume += s.weight * s.reps; // assistance is not weight lifted
    if (!w.exercises.includes(s.exercise)) w.exercises.push(s.exercise);
  }
  const out = [...m.values()];
  for (const w of out) w.sets.sort((a, b) => w.exercises.indexOf(a.exercise) - w.exercises.indexOf(b.exercise) || a.set_order - b.set_order);
  return out.sort((a, b) => b.at.localeCompare(a.at));
}

export type Session = { day: string; at: string; sets: WSet[]; best1rm: number; topWeight: number; volume: number };
export type Lift = { name: string; assisted: boolean; sessions: Session[]; pr1rm: number; prWeight: number; prDay: string; lastDay: string; sinceProgress: number; daysSinceProgress: number; status: "progressing" | "stalled" | "new" | "idle" };

export function toLifts(workouts: Workout[], today: string): Lift[] {
  const by = new Map<string, Session[]>();
  for (const w of [...workouts].reverse()) {
    const per = new Map<string, WSet[]>();
    for (const s of w.sets) (per.get(s.exercise) ?? per.set(s.exercise, []).get(s.exercise)!).push(s);
    for (const [ex, sets] of per) {
      const lifted = sets.filter((s) => s.weight > 0);
      const assisted = isAssisted(ex);
      (by.get(ex) ?? by.set(ex, []).get(ex)!).push({
        day: w.day, at: w.at, sets,
        best1rm: Math.max(0, ...sets.map((s) => strengthScore(ex, s.weight, s.reps))),
        topWeight: assisted ? (lifted.length ? Math.min(...lifted.map((s) => s.weight)) : 0) : Math.max(0, ...lifted.map((s) => s.weight)),
        volume: assisted ? 0 : sets.reduce((a, s) => a + s.weight * s.reps, 0),
      });
    }
  }
  const lifts: Lift[] = [];
  for (const [name, sessions] of by) {
    let pr = 0, prDay = sessions[0].day, prIdx = 0;
    sessions.forEach((s, i) => { if (s.best1rm > pr + 0.01) { pr = s.best1rm; prDay = s.day; prIdx = i; } });
    const since = sessions.length - 1 - prIdx;
    const days = Math.round((Date.parse(today) - Date.parse(prDay)) / 86400000);
    const lastDay = sessions[sessions.length - 1].day;
    const idle = Math.round((Date.parse(today) - Date.parse(lastDay)) / 86400000) > 42;
    const status: Lift["status"] = idle ? "idle" : sessions.length < 4 ? "new" : since >= 4 && days >= 21 && pr > 0 ? "stalled" : "progressing";
    const assisted = isAssisted(name);
    const tops = sessions.map((s) => s.topWeight).filter((w) => w > 0);
    lifts.push({ name, assisted, sessions, pr1rm: pr, prWeight: assisted ? (tops.length ? Math.min(...tops) : 0) : Math.max(0, ...sessions.map((s) => s.topWeight)), prDay, lastDay, sinceProgress: since, daysSinceProgress: days, status });
  }
  return lifts.sort((a, b) => b.lastDay.localeCompare(a.lastDay) || b.sessions.length - a.sessions.length);
}

// Rough muscle-group guess from the exercise name. Order matters: the first match wins.
const GROUPS: [string, RegExp][] = [
  ["Core", /crunch|plank|sit.?up|ab wheel|leg raise|russian twist|\babs?\b|woodchop/i],
  ["Calves", /calf|calves/i],
  ["Legs", /squat|leg press|leg extension|leg curl|hamstring|lunge|split squat|hip thrust|glute|romanian|rdl|stiff.?leg|hack|step.?up|adduct|abduct|good morning/i],
  ["Triceps", /tricep|skull|pushdown|push down|close.?grip bench|jm press|kickback|dip/i],
  ["Biceps", /curl|bicep|chin.?up/i],
  ["Shoulders", /shoulder|overhead|military|lateral raise|front raise|rear delt|face pull|arnold|upright row|shrug|reverse fly/i],
  ["Chest", /bench|chest|pec|fly|flye|push.?up|incline|decline/i],
  ["Back", /row|pull.?up|pulldown|pull down|lat |deadlift|back extension|hyperextension|pullover|t-bar/i],
];
export const groupOf = (exercise: string) => GROUPS.find(([, re]) => re.test(exercise))?.[0] ?? "Other";
export const GROUP_ORDER = ["Chest", "Back", "Shoulders", "Biceps", "Triceps", "Legs", "Calves", "Core"];

export type Week = { start: string; workouts: number; sets: number; volume: number; byGroup: Record<string, number>; minutes: number };

/** The last `n` Monday-start weeks, oldest first, including empty ones. */
export function toWeeks(workouts: Workout[], today: string, n: number): Week[] {
  const first = addDays(weekStartOf(today), -7 * (n - 1));
  const weeks: Week[] = Array.from({ length: n }, (_, i) => ({ start: addDays(first, i * 7), workouts: 0, sets: 0, volume: 0, byGroup: {}, minutes: 0 }));
  for (const w of workouts) {
    const i = Math.floor((Date.parse(weekStartOf(w.day)) - Date.parse(first)) / (7 * 86400000));
    if (i < 0 || i >= n) continue;
    const wk = weeks[i];
    wk.workouts++; wk.volume += w.volume; wk.minutes += w.duration ?? 0;
    for (const s of w.sets) {
      if (s.weight === 0 && s.reps === 0) continue;
      if (s.set_type === "drop" || s.set_type === "mini") continue; // drop and myo series count once, not per drop
      wk.sets++;
      const g = groupOf(s.exercise);
      wk.byGroup[g] = (wk.byGroup[g] ?? 0) + 1;
    }
  }
  return weeks;
}

export const fmtNum = (v: number) => Math.round(v).toLocaleString();
export const fmtW = (v: number) => (Math.round(v * 10) / 10).toString();

/** How a lift's best reads on screen: "135 lb est. max" or, for assisted lifts, "30 lb assist" (less is better). */
export const liftBest = (l: Lift) => (l.assisted ? `${fmtW(l.prWeight)} lb assist` : `${fmtW(l.pr1rm)} lb est. max`);
