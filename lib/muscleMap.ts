import { addDays } from "./dates";
import { groupOf, weekStartOf, type Workout } from "./fitnessStats";

export type MuscleId = "chest" | "shoulders" | "biceps" | "triceps" | "forearms" | "abs" | "quads" | "hamstrings" | "glutes" | "calves" | "back";
export const MUSCLES: { id: MuscleId; label: string; side: "front" | "back" | "both" }[] = [
  { id: "chest", label: "Chest", side: "front" },
  { id: "shoulders", label: "Shoulders", side: "both" },
  { id: "biceps", label: "Biceps", side: "front" },
  { id: "triceps", label: "Triceps", side: "back" },
  { id: "forearms", label: "Forearms", side: "both" },
  { id: "abs", label: "Abs & core", side: "front" },
  { id: "quads", label: "Quads", side: "front" },
  { id: "hamstrings", label: "Hamstrings", side: "back" },
  { id: "glutes", label: "Glutes", side: "back" },
  { id: "calves", label: "Calves", side: "both" },
  { id: "back", label: "Back", side: "back" },
];
export const TARGET_SETS = 10; // a common minimum for growth; 10 to 20 is the usual range

type Hit = { id: MuscleId; w: number };
/**
 * Which muscles a set trains. The main muscle counts as a full set; muscles that help
 * count as half a set ("fractional sets", the counting method that best predicted growth
 * in Pelland et al. 2024). So squats count toward glutes and rows toward biceps.
 */
export function musclesOf(exercise: string): Hit[] {
  const e = exercise.toLowerCase();
  const H = (...xs: [MuscleId, number][]) => xs.map(([id, w]) => ({ id, w }));
  if (/wrist|forearm|grip|farmer|dead hang|plate pinch/.test(e)) return H(["forearms", 1]);
  if (/hip thrust|glute|kickback|abduct|frog pump/.test(e)) return H(["glutes", 1], ["hamstrings", 0.5]);
  if (/romanian|rdl|stiff|good morning/.test(e)) return H(["hamstrings", 1], ["glutes", 0.5], ["back", 0.5]);
  if (/deadlift/.test(e)) return H(["back", 1], ["glutes", 0.5], ["hamstrings", 0.5], ["forearms", 0.5]);
  if (/back extension|hyperextension/.test(e)) return H(["back", 1], ["glutes", 0.5], ["hamstrings", 0.5]);
  if (/leg curl|hamstring|nordic/.test(e)) return H(["hamstrings", 1]);
  if (/lunge|split squat|step up|bulgarian/.test(e)) return H(["quads", 1], ["glutes", 0.5]);
  if (/squat|leg press|hack/.test(e)) return H(["quads", 1], ["glutes", 0.5]);
  if (/adduct|leg extension/.test(e)) return H(["quads", 1]);
  if (/hammer|reverse curl|zottman/.test(e)) return H(["biceps", 1], ["forearms", 0.5]);
  if (/close grip bench/.test(e)) return H(["triceps", 1], ["chest", 0.5]);
  if (/shrug/.test(e)) return H(["back", 1], ["forearms", 0.5]);
  if (/face pull|rear delt|reverse fly/.test(e)) return H(["shoulders", 1], ["back", 0.5]);
  if (/row|pulldown|pull up|pull-up|chin up|chin-up|pullover/.test(e)) return H(["back", 1], ["biceps", 0.5]);
  if (/overhead press|shoulder press|military|arnold/.test(e)) return H(["shoulders", 1], ["triceps", 0.5]);
  if (/bench|chest press|push up|push-up|chest dip|^dip/.test(e)) return H(["chest", 1], ["triceps", 0.5], ["shoulders", 0.5]);
  const g = groupOf(exercise);
  if (g === "Legs") return H(["quads", 1]);
  const id = ({ Chest: "chest", Back: "back", Shoulders: "shoulders", Biceps: "biceps", Triceps: "triceps", Calves: "calves", Core: "abs" } as Record<string, MuscleId>)[g];
  return id ? H([id, 1]) : [];
}
/** The main muscle a set counts toward. */
export const muscleOf = (exercise: string): MuscleId | null => musclesOf(exercise)[0]?.id ?? null;
export const r1 = (n: number) => Math.round(n * 10) / 10;

export type MuscleWeek = { sets: number; volume: number; exercises: { name: string; sets: number; best: string; share: number }[] };
const empty = (): MuscleWeek => ({ sets: 0, volume: 0, exercises: [] });

/** Working sets per muscle for the Monday-start week that begins on `weekStart`. */
export function muscleWeek(workouts: Workout[], weekStart: string): Record<MuscleId, MuscleWeek> {
  const out = Object.fromEntries(MUSCLES.map((m) => [m.id, empty()])) as Record<MuscleId, MuscleWeek>;
  const end = addDays(weekStart, 6);
  const bestOf: Record<string, { v: number; t: string }> = {};
  for (const w of workouts) {
    if (w.day < weekStart || w.day > end) continue;
    for (const s of w.sets) {
      if (s.weight === 0 && s.reps === 0 && !(s.seconds && s.seconds > 0)) continue;
      for (const { id, w: share } of musclesOf(s.exercise)) {
        const m = out[id];
        m.sets += share; m.volume += s.weight * s.reps * share;
        let e = m.exercises.find((x) => x.name === s.exercise);
        if (!e) { e = { name: s.exercise, sets: 0, best: "", share }; m.exercises.push(e); }
        e.sets += share;
        const v = s.weight > 0 ? s.weight * (1 + s.reps / 30) : s.reps || (s.seconds ?? 0);
        const k = id + "|" + s.exercise;
        if (!bestOf[k] || v > bestOf[k].v) bestOf[k] = { v, t: s.weight > 0 ? `${Math.round(s.weight * 10) / 10} × ${s.reps}` : s.reps ? `${s.reps} reps` : `${s.seconds}s` };
        e.best = bestOf[k].t;
      }
    }
  }
  for (const id of Object.keys(out) as MuscleId[]) out[id].exercises.sort((a, b) => b.sets - a.sets);
  return out;
}

/** Sets per week for one muscle, oldest first, ending with the week that starts at `weekStart`. */
export function muscleHistory(workouts: Workout[], id: MuscleId, weekStart: string, n = 8): { start: string; sets: number }[] {
  const first = addDays(weekStart, -7 * (n - 1));
  const rows = Array.from({ length: n }, (_, i) => ({ start: addDays(first, i * 7), sets: 0 }));
  for (const w of workouts) {
    const i = Math.floor((Date.parse(weekStartOf(w.day)) - Date.parse(first)) / (7 * 86400000));
    if (i < 0 || i >= n) continue;
    for (const s of w.sets) if (s.weight > 0 || s.reps > 0 || (s.seconds ?? 0) > 0) rows[i].sets += musclesOf(s.exercise).find((h) => h.id === id)?.w ?? 0;
  }
  return rows;
}

export function lastTrained(workouts: Workout[], id: MuscleId): string | null {
  for (const w of workouts) if (w.sets.some((s) => musclesOf(s.exercise).some((h) => h.id === id))) return w.day;
  return null;
}

/** Real number of working sets in a week (each set once, no matter how many muscles it hits). */
export function weekSetCount(workouts: Workout[], weekStart: string): number {
  const end = addDays(weekStart, 6);
  let n = 0;
  for (const w of workouts) if (w.day >= weekStart && w.day <= end) for (const s of w.sets) if (!(s.weight === 0 && s.reps === 0 && !(s.seconds && s.seconds > 0)) && musclesOf(s.exercise).length) n++;
  return n;
}
