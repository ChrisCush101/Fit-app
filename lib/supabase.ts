import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(url && key);

// Placeholder values keep the build working when the environment variables are
// not set yet. The app shows a setup message instead of calling Supabase.
export const supabase: SupabaseClient = createClient(
  url ?? "http://localhost:54321",
  key ?? "not-configured",
  { auth: { persistSession: true, autoRefreshToken: true } },
);
