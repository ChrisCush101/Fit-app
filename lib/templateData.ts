"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Template, TplItem } from "./liveWorkout";

const friendly = (m: string) => (/workout_templates/.test(m) ? "The database isn't set up yet. Run the Time4Gains SQL in Supabase, then try again." : m);

export function useTemplates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: e } = await supabase.from("workout_templates").select("id,name,exercises").order("sort_order").order("created_at");
    setError(e ? friendly(e.message) : null);
    setTemplates(((data ?? []) as unknown as { id: string; name: string; exercises: TplItem[] }[]).map((t) => ({ id: t.id, name: t.name, exercises: Array.isArray(t.exercises) ? t.exercises : [] })));
    setLoading(false);
  }, []);
  useEffect(() => { load(); }, [load]);

  async function save(t: { id?: string; name: string; exercises: TplItem[] }): Promise<string | null> {
    const { error: e } = t.id
      ? await supabase.from("workout_templates").update({ name: t.name, exercises: t.exercises }).eq("id", t.id)
      : await supabase.from("workout_templates").insert({ name: t.name, exercises: t.exercises, sort_order: templates.length + 1 });
    await load();
    return e ? friendly(e.message) : null;
  }
  async function remove(id: string) {
    await supabase.from("workout_templates").delete().eq("id", id);
    await load();
  }
  return { templates, loading, error, save, remove };
}
