"use client";

import { fmtNum } from "@/lib/fitnessStats";
import type { Summary } from "@/lib/liveWorkout";

const longD = (d: string) => new Date(d + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

/** The Victory screen: a review of the workout you just finished. */
export default function WorkoutSummary({ s, status, onDone }: { s: Summary; status?: "synced" | "queued"; onDone: () => void }) {
  const maxG = Math.max(1, ...s.groups.map((g) => g[1]));
  return (
    <div className="wk-body" style={{ paddingTop: "calc(env(safe-area-inset-top, 0px) + 56px)" }}>
      <div style={{ textAlign: "center" }}>
        <div className="kicker">Workout complete</div>
        <h1 style={{ margin: "4px 0" }}>{s.name}</h1>
        <p className="sub" style={{ margin: 0 }}>{longD(s.day)}</p>
      </div>

      <div className="wk-tiles">
        <div><b>{s.minutes}</b><span>min</span></div>
        <div><b>{fmtNum(s.volume)}</b><span>lb volume</span></div>
        <div><b>{s.sets}</b><span>sets</span></div>
        <div><b>{s.prs.length}</b><span>PR{s.prs.length === 1 ? "" : "s"}</span></div>
      </div>

      {(s.vsLast || status === "queued") && (
        <div className="card" style={{ marginBottom: 12 }}>
          {s.vsLast && (
            <div className="row-sub" style={{ color: s.vsLast.pct >= 0 ? "var(--accent)" : undefined }}>
              {s.vsLast.pct === 0 ? "Same volume as" : `${Math.abs(s.vsLast.pct)}% ${s.vsLast.pct > 0 ? "more" : "less"} volume than`} your last {s.vsLast.name}
            </div>
          )}
          {status === "queued" ? <div className="row-sub">Saved on this phone. It will upload when you're back online.</div> : null}
        </div>
      )}

      {s.prs.length > 0 && (
        <div className="card" style={{ marginBottom: 12, border: "1px solid var(--accent)" }}>
          <div className="kicker">Personal records</div>
          {s.prs.map((p) => <div key={p.exercise} className="row spread"><span>{p.exercise}</span><span className="row-sub">{p.assist != null ? `${p.assist} lb assist (less help)` : `est. max ${p.e1rm} lb`}</span></div>)}
        </div>
      )}

      <div className="card" style={{ marginBottom: 12 }}>
        <div className="kicker">Exercises</div>
        {s.exercises.map((e) => (
          <div key={e.name} style={{ marginTop: 10 }}>
            <div className="row spread"><span className="row-title">{e.name}{e.pr && <span className="wk-pr" style={{ position: "static", marginLeft: 8 }}>PR</span>}</span><span className="row-sub">Best {e.best}</span></div>
            <div className="row-sub">{e.sets.join(" · ")}</div>
          </div>
        ))}
      </div>

      {s.groups.length > 0 && (
        <div className="card" style={{ marginBottom: 12 }}>
          <div className="kicker">Muscles worked (sets)</div>
          {s.groups.map(([g, n]) => (
            <div key={g} className="row" style={{ gap: 8, marginTop: 6 }}>
              <span className="row-sub" style={{ width: 80 }}>{g}</span>
              <div style={{ flex: 1, height: 8, borderRadius: 4, background: "var(--card2)" }}><div style={{ width: `${(n / maxG) * 100}%`, height: "100%", borderRadius: 4, background: "var(--accent)" }} /></div>
              <span className="row-sub" style={{ width: 20, textAlign: "right" }}>{n}</span>
            </div>
          ))}
        </div>
      )}

      {status === "queued" && <p className="msg">Saved on this phone. It will upload when you have signal (open the app again then).</p>}
      <button className="primary" style={{ width: "100%" }} onClick={onDone}>Done</button>
      <div style={{ height: 40 }} />
    </div>
  );
}
