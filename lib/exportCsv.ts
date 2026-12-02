import { supabase } from "./supabase";

const q = (v: unknown) => {
  const s = v == null ? "" : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const two = (n: number) => String(n).padStart(2, "0");
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};

/** Every set the signed-in user has logged, as CSV in the same layout the importer reads. Returns an error message, or null on success. */
export async function downloadMyWorkouts(): Promise<string | null> {
  const lines = ["Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,RPE,Set Type"];
  for (let from = 0; from < 500000; from += 1000) {
    const { data, error } = await supabase.from("workout_sets")
      .select("performed_at,workout_name,duration_min,exercise,set_order,weight,reps,distance,seconds,notes,rpe,set_type")
      .order("performed_at", { ascending: true }).order("id").range(from, from + 999);
    if (error) return error.message;
    const rows = (data ?? []) as unknown as Record<string, unknown>[];
    for (const r of rows) {
      lines.push([
        stamp(String(r.performed_at)), r.workout_name, r.duration_min == null ? "" : `${r.duration_min}m`, r.exercise, r.set_order,
        r.weight, r.reps, r.distance, r.seconds, r.notes, r.rpe, r.set_type,
      ].map(q).join(","));
    }
    if (rows.length < 1000) break;
  }
  if (lines.length === 1) return "You haven't logged any workouts yet.";
  const blob = new Blob([lines.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `time4gains-workouts-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return null;
}
