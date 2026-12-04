"use client";

import { useMemo, useState } from "react";
import { addDays, todayLocal } from "@/lib/dates";
import { fmtNum, weekStartOf, type Lift, type Workout } from "@/lib/fitnessStats";
import { MUSCLES, TARGET_SETS, lastTrained, muscleHistory, muscleOf, muscleWeek, r1, weekSetCount, type MuscleId } from "@/lib/muscleMap";
import { BarChart } from "./FitnessCharts";

import Model, { type IExerciseData, type IMuscleStats, type Muscle } from "react-body-highlighter";
function tier(sets: number): number {
  if (sets <= 0) return 0;
  if (sets < 5) return 1;
  if (sets < TARGET_SETS) return 2;
  if (sets <= 20) return 3;
  return 4;
}
const FILL = ["#4b5272", "color-mix(in srgb, var(--accent) 32%, #4b5272)", "color-mix(in srgb, var(--accent) 62%, #4b5272)", "var(--accent)", "#e0a030"];
const TIER_TEXT = ["Not trained", "Light", "Building", "On target", "High volume"];
const short = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const daysAgo = (d: string) => Math.round((Date.parse(todayLocal()) - Date.parse(d)) / 86400000);

// Which of the library's anatomical regions belong to each of our muscle groups.
const REGIONS: Record<MuscleId, Muscle[]> = {
  chest: ["chest"], shoulders: ["front-deltoids", "back-deltoids"], biceps: ["biceps"], triceps: ["triceps"], forearms: ["forearm"],
  abs: ["abs", "obliques"], quads: ["quadriceps", "adductor", "knees"], hamstrings: ["hamstring"],
  glutes: ["gluteal", "abductors"], calves: ["calves", "left-soleus", "right-soleus"], back: ["trapezius", "upper-back", "lower-back"],
};
const OWNER = new Map<string, MuscleId>();
for (const [id, rs] of Object.entries(REGIONS) as [MuscleId, Muscle[]][]) for (const r of rs) OWNER.set(r, id);
// Color for N sets: index = N - 1 (the library picks the color by how many sets a region has).
const COLORS = Array.from({ length: 40 }, (_, i) => FILL[tier(i + 1)]);

function Figure({ view, sets, onPick }: { view: "front" | "back"; sets: Record<MuscleId, number>; onPick: (id: MuscleId) => void }) {
  const data: IExerciseData[] = (Object.keys(REGIONS) as MuscleId[]).filter((id) => sets[id] > 0).map((id) => ({ name: id, muscles: REGIONS[id], frequency: Math.min(40, Math.max(1, Math.round(sets[id]))) }));
  return (
    <Model type={view === "front" ? "anterior" : "posterior"} data={data} bodyColor="#3a3f5c" highlightedColors={COLORS}
      style={{ width: "100%", maxWidth: 300, margin: "0 auto" }} svgStyle={{ display: "block", maxHeight: 560 }}
      onClick={({ muscle }: IMuscleStats) => { const id = OWNER.get(muscle); if (id) onPick(id); }} />
  );
}

/** A body map: each muscle shaded by how many sets you did that week. Tap one for details. */
export default function BodyMap({ workouts, lifts, children }: { workouts: Workout[]; lifts: Lift[]; children?: React.ReactNode }) {
  const today = todayLocal();
  const thisWeek = weekStartOf(today);
  const [off, setOff] = useState(0);
  const [view, setView] = useState<"front" | "back">("front");
  const [sel, setSel] = useState<MuscleId | null>(null);
  const start = addDays(thisWeek, off * 7);
  const wk = useMemo(() => muscleWeek(workouts, start), [workouts, start]);
  const sets = Object.fromEntries(MUSCLES.map((m) => [m.id, wk[m.id].sets])) as Record<MuscleId, number>;
  const pick = (id: MuscleId) => {
    setSel(id);
    const side = MUSCLES.find((m) => m.id === id)!.side;
    if (side !== "both" && side !== view) setView(side);
  };
  const total = weekSetCount(workouts, start);

  return (
    <>
      <h2 style={{ margin: "4px 0 8px" }}>Muscles trained</h2>
      <div className="bm-layout">
        <div className="bm-left">
          <div className="row spread" style={{ marginBottom: 8, gap: 8 }}>
            <div className="row" style={{ gap: 6, flex: 1, justifyContent: "space-between" }}>
              <button onClick={() => setOff(off - 1)} aria-label="Previous week">‹</button>
              <div style={{ textAlign: "center" }}>
                <div className="row-title">{off === 0 ? "This week" : off === -1 ? "Last week" : `${-off} weeks ago`}</div>
                <div className="row-sub">{short(start)} – {short(addDays(start, 6))} · {total} sets</div>
              </div>
              <button onClick={() => setOff(off + 1)} disabled={off >= 0} aria-label="Next week">›</button>
            </div>
          </div>
          <div className="seg bm-seg" style={{ marginBottom: 8 }}>
            {(["front", "back"] as const).map((v) => <button key={v} className={view === v ? "on" : ""} style={{ flex: 1, minHeight: 34 }} onClick={() => setView(v)}>{v === "front" ? "Front" : "Back"}</button>)}
          </div>

          <div className="card" style={{ padding: 8 }}>
            <div className="bm-figs">
              {(["front", "back"] as const).map((v) => (
                <div key={v} className={`bm-fig${view === v ? "" : " off"}`}>
                  <div className="row-sub bm-cap">{v === "front" ? "Front" : "Back"}</div>
                  <Figure view={v} sets={sets} onPick={pick} />
                </div>
              ))}
            </div>
            <div className="row" style={{ gap: 10, flexWrap: "wrap", justifyContent: "center", marginTop: 6 }}>
              {FILL.map((f, i) => <span key={i} className="row-sub row" style={{ gap: 4 }}><span style={{ width: 10, height: 10, borderRadius: 3, background: f, display: "inline-block" }} />{i === 0 ? "None" : i === 1 ? "1–4" : i === 2 ? `5–${TARGET_SETS - 1}` : i === 3 ? `${TARGET_SETS}–20` : "21+"}</span>)}
            </div>
          </div>
        </div>

        <div className="bm-right">
          <div className="row" style={{ gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
            {MUSCLES.map((m) => (
              <button key={m.id} className={sel === m.id ? "primary" : ""} style={{ fontSize: 13, padding: "5px 10px", minHeight: 0 }} onClick={() => pick(m.id)}>{m.label} · {r1(sets[m.id])}</button>
            ))}
          </div>

          {sel ? <Detail id={sel} workouts={workouts} lifts={lifts} start={start} thisWeek={thisWeek} wk={wk[sel]} /> : <p className="row-sub">Tap a muscle (or one of the buttons) to see its sets, exercises and trend. Muscles that help in a lift count as half a set, so squats also count toward glutes and rows toward biceps.</p>}
          {children}
        </div>
      </div>
    </>
  );
}

function Detail({ id, workouts, lifts, start, thisWeek, wk }: { id: MuscleId; workouts: Workout[]; lifts: Lift[]; start: string; thisWeek: string; wk: ReturnType<typeof muscleWeek>[MuscleId] }) {
  const m = MUSCLES.find((x) => x.id === id)!;
  const hist = muscleHistory(workouts, id, start, 8);
  const last = lastTrained(workouts, id);
  const top = lifts.filter((l) => muscleOf(l.name) === id && l.pr1rm > 0 && !l.assisted).sort((a, b) => b.pr1rm - a.pr1rm).slice(0, 3);
  const t = tier(wk.sets);
  const avg4 = hist.slice(-5, -1).reduce((s, h) => s + h.sets, 0) / 4;
  const need = Math.ceil(TARGET_SETS - wk.sets);
  return (
    <div className="card">
      <div className="row spread" style={{ gap: 8 }}>
        <h2 style={{ margin: 0 }}>{m.label}</h2>
        <span className="row-sub" style={{ color: t === 3 ? "var(--accent)" : t === 4 ? "#e0a030" : undefined }}>{r1(wk.sets)} sets · {TIER_TEXT[t]}</span>
      </div>
      <p className="row-sub" style={{ margin: "6px 0" }}>
        {start === thisWeek && need > 0 ? `${need} more set${need === 1 ? "" : "s"} gets you to ${TARGET_SETS} this week. ` : ""}
        {last ? `Last trained ${short(last)} (${daysAgo(last) === 0 ? "today" : `${daysAgo(last)} day${daysAgo(last) === 1 ? "" : "s"} ago`}). ` : "Not trained yet. "}
        {avg4 > 0 ? `Your 4-week average is ${Math.round(avg4 * 10) / 10} sets a week.` : ""}
      </p>
      <div className="kicker" style={{ margin: "10px 0 4px" }}>Sets per week</div>
      <BarChart height={110} items={hist.map((h, i) => ({ label: short(h.start).replace(" ", " "), value: r1(h.sets), highlight: i === hist.length - 1 }))} />
      <div className="kicker" style={{ margin: "12px 0 4px" }}>Exercises this week</div>
      {wk.exercises.length === 0 && <p className="row-sub">Nothing logged for this muscle in this week.</p>}
      {wk.exercises.map((e) => (
        <div key={e.name} className="row spread" style={{ gap: 8, padding: "3px 0" }}>
          <span>{e.name}</span><span className="row-sub">{r1(e.sets)} sets{e.share < 1 ? " (counts half)" : ""} · best {e.best}</span>
        </div>
      ))}
      {wk.volume > 0 && <p className="row-sub" style={{ marginTop: 6 }}>Volume {fmtNum(wk.volume)} lb</p>}
      {top.length > 0 && (
        <>
          <div className="kicker" style={{ margin: "12px 0 4px" }}>Strongest lifts</div>
          {top.map((l) => <div key={l.name} className="row spread"><span>{l.name}</span><span className="row-sub">est. max {Math.round(l.pr1rm)} lb</span></div>)}
        </>
      )}
    </div>
  );
}
