"use client";

import { useMemo, useState } from "react";
import { centerTab, useSegScroll } from "@/lib/useSegScroll";
import { todayLocal } from "@/lib/dates";
import { useWorkoutSets } from "@/lib/fitnessData";
import { GROUP_ORDER, fmtNum, fmtW, liftBest, strengthScore, toWeeks, type Lift, type Workout } from "@/lib/fitnessStats";
import { parseStrong, type ParseResult } from "@/lib/strongCsv";
import { BarChart, LineChart } from "./FitnessCharts";
import TrainTab from "./TrainTab";
import BodyMap from "./BodyMap";
import { useRouter } from "next/navigation";
import { EDIT_KEY, deleteSaved, draftFromSaved, saveDraft } from "@/lib/liveWorkout";

type Tab = "train" | "overview" | "lifts" | "history" | "import";
const short = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
const longD = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric" });
const setText = (s: { weight: number; reps: number; seconds: number | null; distance: number | null }) =>
  s.weight > 0 ? `${fmtW(s.weight)} × ${s.reps}` : s.reps > 0 ? `${s.reps} reps` : s.seconds ? `${s.seconds}s` : s.distance ? `${s.distance}` : "–";

/** Log workouts, and see progress per lift, weekly volume, stalls, and history. */
export default function FitnessView() {
  const d = useWorkoutSets();
  const { segRef, segEdge } = useSegScroll();
  const [tab, setTab] = useState<Tab>("train");
  const [pick, setPick] = useState<string | null>(null);
  const has = d.workouts.length > 0;

  return (
    <>
      <div ref={segRef} onScroll={segEdge} className="seg seg-scroll" style={{ marginBottom: 14 }}>
        {(["train", "overview", "lifts", "history", "import"] as Tab[]).map((t) => (
          <button key={t} className={tab === t ? "on" : ""} onClick={(e) => { setTab(t); centerTab(e); }}>{t[0].toUpperCase() + t.slice(1)}</button>
        ))}
      </div>
      {d.error && <p className="msg">Something went wrong: {d.error}</p>}
      {d.offline && <p className="msg">You are offline. Showing your last saved data; a workout you finish will upload when you are back online.</p>}
      {d.loading && <p className="sub">Loading your workouts…</p>}

      {!d.loading && !has && tab !== "import" && tab !== "train" && (
        <div className="card">
          <p style={{ margin: "0 0 10px" }}>No workouts yet. Log your first one on the Train tab, or bring your history over from Strong.</p>
          <button className="primary" onClick={() => setTab("import")}>Bring my history</button>
        </div>
      )}
      {tab === "train" && <TrainTab workouts={d.workouts} onSynced={d.reload} />}
      {has && tab === "overview" && <><BodyMap workouts={d.workouts} lifts={d.lifts}><Overview workouts={d.workouts} lifts={d.lifts} /></BodyMap><Attention lifts={d.lifts} onLift={(n) => { setPick(n); setTab("lifts"); }} /></>}
      {has && tab === "lifts" && <Lifts lifts={d.lifts} pick={pick} setPick={setPick} />}
      {has && tab === "history" && <History workouts={d.workouts} reload={d.reload} />}
      {tab === "import" && <Import d={d} />}
    </>
  );
}

function Overview({ workouts }: { workouts: Workout[]; lifts: Lift[] }) {
  const today = todayLocal();
  const [metric, setMetric] = useState<"workouts" | "volume" | "sets">("workouts");
  const weeks = useMemo(() => toWeeks(workouts, today, 12), [workouts, today]);
  const cur = weeks[weeks.length - 1], prev = weeks[weeks.length - 2];
  const last8 = weeks.slice(-9, -1);
  const avg = last8.reduce((s, w) => s + w.workouts, 0) / (last8.length || 1);
  const last = workouts[0];
  const volDelta = prev.volume > 0 ? Math.round(((cur.volume - prev.volume) / prev.volume) * 100) : null;
  const val = (w: typeof cur) => (metric === "workouts" ? w.workouts : metric === "volume" ? Math.round(w.volume) : w.sets);

  return (
    <>
      <div className="fit-grid">
        <div className="card fit-stat"><div className="kicker">This week</div><div className="big">{cur.workouts}</div><div className="row-sub">workouts · {cur.sets} sets</div></div>
        <div className="card fit-stat"><div className="kicker">Avg per week</div><div className="big">{avg.toFixed(1)}</div><div className="row-sub">last 8 weeks</div></div>
        <div className="card fit-stat"><div className="kicker">Volume this week</div><div className="big">{fmtNum(cur.volume)}</div><div className="row-sub">lb{volDelta !== null ? ` · ${volDelta >= 0 ? "+" : ""}${volDelta}% vs last week` : ""}</div></div>
        <div className="card fit-stat"><div className="kicker">Last workout</div><div className="big" style={{ fontSize: 20 }}>{last.name || "Workout"}</div><div className="row-sub">{short(last.day)}</div></div>
      </div>

      <div className="card">
        <div className="row spread fit-card-head" style={{ marginBottom: 6 }}>
          <h2 style={{ margin: 0 }}>Last 12 weeks</h2>
          <div className="seg" style={{ margin: 0 }}>
            {(["workouts", "volume", "sets"] as const).map((m) => <button key={m} className={metric === m ? "on" : ""} onClick={() => setMetric(m)}>{m[0].toUpperCase() + m.slice(1)}</button>)}
          </div>
        </div>
        <BarChart items={weeks.map((w, i) => ({ label: short(w.start), value: val(w), display: metric === "volume" ? `${Math.round(val(w) / 1000)}k` : String(val(w)), highlight: i === weeks.length - 1 }))} />
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Hard sets per muscle</h2>
        <p className="row-sub" style={{ margin: "0 0 8px" }}>This week vs last week. Most people grow well on roughly 10 to 20 sets per muscle a week. Muscle groups are guessed from exercise names.</p>
        {GROUP_ORDER.map((g) => {
          const c = cur.byGroup[g] ?? 0, p = prev.byGroup[g] ?? 0;
          return (
            <div key={g} className="fit-hbar">
              <span className="name">{g}</span>
              <div className="track"><div className="fill" style={{ width: `${Math.min(100, (c / 20) * 100)}%` }} /></div>
              <span className="num">{c}</span>
              <span className="row-sub" style={{ width: 44 }}>({p})</span>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Attention({ lifts, onLift }: { lifts: Lift[]; onLift: (n: string) => void }) {
  const today = todayLocal();
  const stalled = lifts.filter((l) => l.status === "stalled").sort((a, b) => b.sessions.length - a.sessions.length).slice(0, 6);
  const prs = lifts.filter((l) => l.sessions.length >= 2 && l.status !== "idle" && Date.parse(today) - Date.parse(l.prDay) <= 30 * 86400000 && l.sinceProgress === 0).slice(0, 6);
  return (
    <>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Needs attention</h2>
        {stalled.length === 0 ? <p className="row-sub" style={{ margin: 0 }}>No stalled lifts. Everything you train regularly is moving.</p> : (
          <>
            {stalled.map((l) => (
              <div key={l.name} className="row spread" style={{ gap: 8, padding: "6px 0" }}>
                <div className="grow">
                  <button className="link" onClick={() => onLift(l.name)} style={{ textAlign: "left" }}>{l.name}</button>
                  <div className="row-sub">{l.assisted ? "No less assistance" : "No new estimated max"} in {l.sinceProgress} sessions ({Math.round(l.daysSinceProgress / 7)} weeks). Best: {liftBest(l)}.</div>
                </div>
              </div>
            ))}
            <p className="row-sub" style={{ margin: "8px 0 0" }}>To get moving: add a rep to every set before adding weight, take one lighter week, or swap the variation for 4 to 6 weeks. Check protein and sleep too.</p>
          </>
        )}
      </div>

      {prs.length > 0 && (
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Recent records</h2>
          {prs.map((l) => (
            <div key={l.name} className="row spread" style={{ padding: "4px 0" }}>
              <button className="link" onClick={() => onLift(l.name)}>{l.name}</button>
              <span className="row-sub">{liftBest(l)} · {short(l.prDay)}</span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}

function Lifts({ lifts, pick, setPick }: { lifts: Lift[]; pick: string | null; setPick: (n: string | null) => void }) {
  const [q, setQ] = useState("");
  const lift = lifts.find((l) => l.name === pick) ?? null;
  const list = lifts.filter((l) => l.name.toLowerCase().includes(q.toLowerCase()));

  if (lift) {
    const pts = lift.sessions.filter((s) => (lift.assisted ? s.topWeight : s.best1rm) > 0).map((s) => ({ label: short(s.day), y: lift.assisted ? s.topWeight : s.best1rm }));
    const top = lift.sessions.filter((s) => s.topWeight > 0).map((s) => ({ label: short(s.day), y: s.topWeight }));
    const lastS = lift.sessions[lift.sessions.length - 1];
    const recent = [...lift.sessions].reverse().slice(0, 8);
    const best = (s: typeof lastS) => s.sets.reduce((b, x) => (strengthScore(lift.name, x.weight, x.reps) > strengthScore(lift.name, b.weight, b.reps) ? x : b), s.sets[0]);
    return (
      <>
        <button className="link" onClick={() => setPick(null)}>‹ All lifts</button>
        <h2 style={{ margin: "6px 0" }}>{lift.name} <span className={`fit-pill ${lift.status}`}>{lift.status === "stalled" ? "stalled" : lift.status === "progressing" ? "progressing" : lift.status === "new" ? "new" : "not lately"}</span></h2>
        <div className="fit-grid">
          <div className="card fit-stat"><div className="kicker">{lift.assisted ? "Least assistance" : "Est. 1-rep max"}</div><div className="big">{lift.assisted ? (lift.prWeight ? fmtW(lift.prWeight) : "–") : lift.pr1rm ? fmtW(lift.pr1rm) : "–"}</div><div className="row-sub">{short(lift.prDay)}</div></div>
          <div className="card fit-stat"><div className="kicker">{lift.assisted ? "First time" : "Heaviest set"}</div><div className="big">{lift.assisted ? (lift.sessions[0].topWeight ? fmtW(lift.sessions[0].topWeight) : "–") : lift.prWeight ? fmtW(lift.prWeight) : "–"}</div><div className="row-sub">lb</div></div>
          <div className="card fit-stat"><div className="kicker">Sessions</div><div className="big">{lift.sessions.length}</div><div className="row-sub">last {short(lift.lastDay)}</div></div>
          <div className="card fit-stat"><div className="kicker">Last time</div><div className="big" style={{ fontSize: 18 }}>{setText(best(lastS))}</div><div className="row-sub">best set</div></div>
        </div>
        {pts.length > 1 && <div className="card"><div className="kicker" style={{ marginBottom: 6 }}>{lift.assisted ? "Assistance each session (lb): lower is better" : "Estimated 1-rep max (lb)"}</div><LineChart points={pts} unit=" lb" /></div>}
        {!lift.assisted && top.length > 1 && <div className="card"><div className="kicker" style={{ marginBottom: 6 }}>Heaviest set each session (lb)</div><LineChart points={top} unit=" lb" /></div>}
        {lift.status === "stalled" && <div className="card"><p style={{ margin: 0 }}>{lift.assisted ? "No less assistance" : "No new estimated max"} in {lift.sinceProgress} sessions. Try {lift.assisted ? "adding a rep to every set before lowering the assistance," : "adding a rep to every set before adding weight,"} a lighter week, or a variation for a few weeks.</p></div>}
        <div className="card">
          <h2 style={{ marginTop: 0 }}>Recent sessions</h2>
          {recent.map((s) => (
            <div key={s.at} style={{ padding: "6px 0", borderTop: "1px solid var(--line)" }}>
              <div className="row spread"><strong>{longD(s.day)}</strong><span className="row-sub">{lift.assisted ? "" : `${fmtNum(s.volume)} lb volume`}</span></div>
              <div className="row-sub">{s.sets.map(setText).join(" · ")}</div>
            </div>
          ))}
        </div>
      </>
    );
  }

  return (
    <>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your lifts" aria-label="Search lifts" />
      <div className="list">
        {list.map((l) => (
          <div key={l.name} className="item row tap" onClick={() => setPick(l.name)}>
            <div className="grow">
              <div className="row-title">{l.name}</div>
              <div className="row-sub">{l.sessions.length} sessions · last {short(l.lastDay)}{l.pr1rm ? ` · ${liftBest(l)}` : ""}</div>
            </div>
            {l.status === "stalled" && <span className="fit-pill stalled">stalled</span>}
            {l.status === "progressing" && <span className="fit-pill progressing">up</span>}
          </div>
        ))}
        {list.length === 0 && <p className="sub">No lifts match.</p>}
      </div>
    </>
  );
}

function History({ workouts, reload }: { workouts: Workout[]; reload: () => Promise<void> }) {
  const router = useRouter();
  const [open, setOpen] = useState<string | null>(null);
  const [err, setErr] = useState("");
  async function edit(w: Workout) {
    const dr = await draftFromSaved(w.at);
    if (!dr) { setErr("Couldn't open that workout."); return; }
    saveDraft(dr, EDIT_KEY);
    router.push("/fitness/workout/edit");
  }
  async function del(w: Workout) {
    if (!window.confirm(`Delete ${w.name || "this workout"} from ${longD(w.day)}? This can't be undone.`)) return;
    const e = await deleteSaved(w.at);
    if (e) setErr(e); else await reload();
  }
  const [limit, setLimit] = useState(30);
  return (
    <div className="list">
      {err && <p className="msg">{err}</p>}
      {workouts.slice(0, limit).map((w) => (
        <div key={w.key} className="item">
          <div className="row spread tap" onClick={() => setOpen(open === w.key ? null : w.key)}>
            <div>
              <div className="row-title">{w.name || "Workout"}</div>
              <div className="row-sub">{longD(w.day)} · {w.exercises.length} exercises · {w.sets.length} sets{w.duration ? ` · ${w.duration} min` : ""}</div>
            </div>
            <span className="row-sub">{fmtNum(w.volume)} lb</span>
          </div>
          {open === w.key && w.exercises.map((ex) => (
            <div key={ex} style={{ marginTop: 8 }}>
              <div className="kicker">{ex}</div>
              <div className="row-sub">{w.sets.filter((s) => s.exercise === ex).map(setText).join(" · ")}</div>
            </div>
          ))}
          {open === w.key && (
            <div className="row" style={{ gap: 12, marginTop: 10 }}>
              <button onClick={() => edit(w)}>Edit workout</button>
              <button className="link" style={{ color: "var(--bad)" }} onClick={() => del(w)}>Delete</button>
            </div>
          )}
        </div>
      ))}
      {limit < workouts.length && <button onClick={() => setLimit(limit + 30)}>Show more</button>}
    </div>
  );
}

function Import({ d }: { d: ReturnType<typeof useWorkoutSets> }) {
  const [parsed, setParsed] = useState<ParseResult | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [msg, setMsg] = useState("");
  const [confirm, setConfirm] = useState(false);

  function read(t: string) { setMsg(""); setParsed(t.trim() ? parseStrong(t) : null); }
  const first = parsed?.rows.reduce((m, r) => (r.performed_at < m ? r.performed_at : m), "9999") ?? "";
  const lastD = parsed?.rows.reduce((m, r) => (r.performed_at > m ? r.performed_at : m), "") ?? "";
  const nWork = parsed ? new Set(parsed.rows.map((r) => r.performed_at)).size : 0;

  async function go() {
    if (!parsed || parsed.rows.length === 0) return;
    setBusy(true); setProgress(0); setMsg("");
    const r = await d.importRows(parsed.rows, setProgress);
    setBusy(false);
    setMsg(r.error ? `Stopped: ${r.error} (${r.added} sets saved before that.)` : `Done. Added ${r.added.toLocaleString()} new sets${r.added < parsed.rows.length ? `, skipped ${(parsed.rows.length - r.added).toLocaleString()} you already had` : ""}.`);
    if (!r.error) { setParsed(null); setText(""); }
  }

  return (
    <>
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Bring your workout history</h2>
        <p className="row-sub" style={{ margin: "0 0 8px" }}>Works with <strong>Strong</strong> exports today. Other apps (like Hevy) are coming, so tell us what you use in Settings.</p>
        <ol style={{ margin: "0 0 12px", paddingLeft: 20 }}>
          <li>In Strong, open <strong>Profile</strong>, then <strong>Settings</strong> (gear), then <strong>Export Strong Data</strong>.</li>
          <li>Save the CSV file, then pick it below. Or open it and paste the text.</li>
          <li>Re-import anytime for newer workouts. Sets you already imported are skipped.</li>
        </ol>
        <p className="row-sub" style={{ margin: "0 0 12px" }}>Weights here are in pounds. If your old app was set to kg, switch it to lb before you export, or your numbers will be off.</p>
        <input type="file" accept=".csv,text/csv,text/plain" aria-label="Workout CSV file" onChange={async (e) => { const f = e.target.files?.[0]; if (f) { const t = await f.text(); setText(""); read(t); } }} />
        <textarea rows={3} value={text} placeholder="Or paste the CSV text here" aria-label="Paste CSV" onChange={(e) => { setText(e.target.value); read(e.target.value); }} />
        {parsed?.error && <p className="sub" style={{ color: "var(--bad)" }}>{parsed.error}</p>}
        {parsed && !parsed.error && (
          <>
            <p style={{ margin: "8px 0" }}>Found <strong>{parsed.rows.length.toLocaleString()}</strong> sets in <strong>{nWork.toLocaleString()}</strong> workouts, {short(first.slice(0, 10))} to {short(lastD.slice(0, 10))}.{parsed.skipped > 0 ? ` (${parsed.skipped.toLocaleString()} rows skipped, like rest timers.)` : ""}</p>
            <button className="primary" disabled={busy || parsed.rows.length === 0} onClick={go}>{busy ? `Importing… ${Math.round((progress / parsed.rows.length) * 100)}%` : "Import"}</button>
          </>
        )}
        {msg && <p className="sub" style={{ margin: "10px 0 0" }}>{msg}</p>}
      </div>
      {d.sets.length > 0 && (
        <div className="card">
          <div className="row spread">
            <span className="row-sub">{d.sets.length.toLocaleString()} sets stored · latest {short(d.workouts[0].day)}</span>
            {confirm
              ? <button style={{ color: "var(--bad)" }} onClick={async () => { await d.deleteAll(); setConfirm(false); }}>Yes, delete everything</button>
              : <button className="link" style={{ color: "var(--bad)" }} onClick={() => setConfirm(true)}>Delete all imported data</button>}
          </div>
        </div>
      )}
    </>
  );
}
