export type SetRow = {
  performed_at: string; // ISO
  workout_name: string;
  duration_min: number | null;
  exercise: string;
  set_order: number;
  weight: number;
  reps: number;
  distance: number | null;
  seconds: number | null;
  rpe: number | null;
  notes: string | null;
};

/** Splits CSV text into rows, handling quotes, doubled quotes, a BOM, and comma or semicolon delimiters. */
export function parseCsv(text: string): string[][] {
  const t = text.replace(/^﻿/, "");
  const first = t.split(/\r?\n/, 1)[0] ?? "";
  const delim = (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) {
      if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((x) => x.trim() !== "")) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((x) => x.trim() !== "")) rows.push(row);
  return rows;
}

const numOrNull = (s: string | undefined) => {
  if (s == null || s.trim() === "") return null;
  const v = Number(s.replace(",", "."));
  return Number.isFinite(v) ? v : null;
};

/** "1h 5m", "45m", "1h 5m 30s", or plain seconds. */
export function parseDuration(s: string | undefined): number | null {
  if (!s || !s.trim()) return null;
  const h = /(\d+)\s*h/i.exec(s), m = /(\d+)\s*m/i.exec(s), sec = /(\d+)\s*s/i.exec(s);
  if (h || m || sec) return Math.round((h ? +h[1] * 60 : 0) + (m ? +m[1] : 0) + (sec ? +sec[1] / 60 : 0));
  const v = Number(s);
  return Number.isFinite(v) ? Math.round(v / 60) : null;
}

export type ParseResult = { rows: SetRow[]; skipped: number; error?: string };

/** Turns a Strong export into set rows. Rest-timer rows and empty sets are skipped. */
export function parseStrong(text: string): ParseResult {
  const grid = parseCsv(text);
  if (grid.length < 2) return { rows: [], skipped: 0, error: "That file looks empty." };
  const head = grid[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.some((n) => h === n || h.startsWith(n)));
  const ci = {
    date: col("date"), name: col("workout name"), dur: col("duration"), ex: col("exercise name", "exercise"),
    order: col("set order"), w: col("weight"), reps: col("reps"), dist: col("distance"), sec: col("seconds"),
    notes: head.findIndex((h) => h === "notes"), rpe: col("rpe"),
  };
  if (ci.date < 0 || ci.ex < 0 || ci.reps < 0 || ci.w < 0) return { rows: [], skipped: 0, error: "This doesn't look like a Strong export. It should have Date, Exercise Name, Weight and Reps columns." };

  const rows: SetRow[] = [];
  let skipped = 0;
  for (const r of grid.slice(1)) {
    const exercise = (r[ci.ex] ?? "").trim();
    const order = (r[ci.order] ?? "").trim();
    if (!exercise || (ci.order >= 0 && order !== "" && !/^\d+$/.test(order) && !/^w$/i.test(order))) { skipped++; continue; }
    const when = new Date((r[ci.date] ?? "").trim().replace(" ", "T"));
    if (isNaN(when.getTime())) { skipped++; continue; }
    const weight = numOrNull(r[ci.w]) ?? 0, reps = numOrNull(r[ci.reps]) ?? 0;
    const distance = ci.dist >= 0 ? numOrNull(r[ci.dist]) : null, seconds = ci.sec >= 0 ? numOrNull(r[ci.sec]) : null;
    if (weight === 0 && reps === 0 && !distance && !seconds) { skipped++; continue; }
    rows.push({
      performed_at: when.toISOString(),
      workout_name: ci.name >= 0 ? (r[ci.name] ?? "").trim() : "",
      duration_min: ci.dur >= 0 ? parseDuration(r[ci.dur]) : null,
      exercise,
      set_order: /^\d+$/.test(order) ? Number(order) : 0,
      weight, reps,
      distance: distance || null, seconds: seconds || null,
      rpe: ci.rpe >= 0 ? numOrNull(r[ci.rpe]) : null,
      notes: ci.notes >= 0 ? (r[ci.notes] ?? "").trim() || null : null,
    });
  }
  return { rows, skipped };
}
