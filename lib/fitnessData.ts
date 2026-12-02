"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "./supabase";
import { todayLocal } from "./dates";
import type { SetRow } from "./strongCsv";
import { readCache, writeCache } from "./offlineCache";
import { toLifts, toWorkouts, type WSet } from "./fitnessStats";

const COLS = "performed_at,workout_name,duration_min,exercise,set_order,weight,reps,distance,seconds,rpe,notes";
const COLS_T = COLS + ",set_type";
const friendly = (m: string) =>
  /workout_sets/.test(m) ? "The database isn't set up yet. Run the Time4Gains SQL in Supabase, then try again." : m;

export function useWorkoutSets() {
  const [sets, setSets] = useState<WSet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const load = useCallback(async () => {
    const all: WSet[] = [];
    let cols = COLS_T; // falls back to the old columns for databases without set types
    for (let from = 0; from < 200000; from += 1000) {
      let { data, error: e } = await supabase.from("workout_sets").select(cols).order("performed_at", { ascending: false }).order("id").range(from, from + 999);
      if (e && /set_type/.test(e.message) && cols === COLS_T) { cols = COLS; ({ data, error: e } = await supabase.from("workout_sets").select(cols).order("performed_at", { ascending: false }).order("id").range(from, from + 999)); }
      if (e) {
        const cached = readCache<WSet[]>("sets");
        if (cached && !/workout_sets/.test(e.message)) { setSets(cached); setOffline(true); setError(null); }
        else setError(friendly(e.message));
        setLoading(false);
        return;
      }
      const rows = (data ?? []) as unknown as Record<string, unknown>[];
      for (const r of rows) all.push({
        performed_at: String(r.performed_at), workout_name: String(r.workout_name ?? ""), duration_min: r.duration_min == null ? null : Number(r.duration_min),
        exercise: String(r.exercise), set_order: Number(r.set_order ?? 0), weight: Number(r.weight ?? 0), reps: Number(r.reps ?? 0),
        distance: r.distance == null ? null : Number(r.distance), seconds: r.seconds == null ? null : Number(r.seconds),
        rpe: r.rpe == null ? null : Number(r.rpe), notes: (r.notes as string | null) ?? null, set_type: (r.set_type as string | undefined) ?? "normal",
      });
      if (rows.length < 1000) break;
    }
    setError(null);
    setOffline(false);
    writeCache("sets", all);
    setSets(all);
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  const workouts = useMemo(() => toWorkouts(sets), [sets]);
  const lifts = useMemo(() => toLifts(workouts, todayLocal()), [workouts]);

  /** Uploads in chunks. Sets you already imported are skipped, so re-uploading a newer export is safe. */
  async function importRows(rows: SetRow[], onProgress: (done: number) => void): Promise<{ added: number; error?: string }> {
    let added = 0;
    for (let i = 0; i < rows.length; i += 500) {
      const { data, error: e } = await supabase.from("workout_sets")
        .upsert(rows.slice(i, i + 500), { onConflict: "user_id,performed_at,exercise,set_order,weight,reps", ignoreDuplicates: true }).select("id");
      if (e) { await load(); return { added, error: friendly(e.message) }; }
      added += data?.length ?? 0;
      onProgress(Math.min(rows.length, i + 500));
    }
    await load();
    return { added };
  }

  async function deleteAll() {
    const { error: e } = await supabase.from("workout_sets").delete().gte("performed_at", "1900-01-01");
    await load();
    if (e) setError(friendly(e.message));
  }

  return { sets, workouts, lifts, loading, error, offline, importRows, deleteAll, reload: async () => { await load(); } };
}
