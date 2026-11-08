"use client";

/** A small line chart. x values are labels in order; y values are numbers. */
export function LineChart({ points, unit = "", height = 160 }: { points: { label: string; y: number }[]; unit?: string; height?: number }) {
  if (points.length === 0) return null;
  const W = 600, H = height, padL = 40, padR = 10, padT = 10, padB = 22;
  const ys = points.map((p) => p.y);
  let lo = Math.min(...ys), hi = Math.max(...ys);
  if (hi === lo) { hi += 1; lo -= 1; }
  const span = hi - lo; lo -= span * 0.08; hi += span * 0.08;
  const x = (i: number) => padL + (points.length === 1 ? (W - padL - padR) / 2 : (i / (points.length - 1)) * (W - padL - padR));
  const y = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);
  const path = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.y).toFixed(1)}`).join(" ");
  const ticks = [lo, (lo + hi) / 2, hi].map((v) => Math.round(v));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Progress chart" style={{ display: "block" }}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={padL} x2={W - padR} y1={y(t)} y2={y(t)} stroke="currentColor" opacity={0.12} />
          <text x={padL - 6} y={y(t) + 4} textAnchor="end" fontSize="11" fill="currentColor" opacity={0.6}>{t}</text>
        </g>
      ))}
      <path d={path} fill="none" stroke="var(--accent)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.y)} r={points.length > 40 ? 0 : 3.5} fill="var(--accent)"><title>{`${p.label}: ${Math.round(p.y)}${unit}`}</title></circle>)}
      <text x={padL} y={H - 5} fontSize="11" fill="currentColor" opacity={0.6}>{points[0].label}</text>
      <text x={W - padR} y={H - 5} textAnchor="end" fontSize="11" fill="currentColor" opacity={0.6}>{points[points.length - 1].label}</text>
    </svg>
  );
}

/** Vertical bars, one per item. */
export function BarChart({ items, height = 130 }: { items: { label: string; value: number; display?: string; highlight?: boolean }[]; height?: number }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <div className="fit-scroll" ref={(el) => { if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = el.scrollWidth; }}>
    <div className="fit-bars" style={{ height, ["--n" as string]: items.length }}>
      {items.map((it, i) => (
        <div key={i} className="fit-bar-col" title={`${it.label}: ${it.display ?? it.value}`}>
          <span className="fit-bar-val">{it.value > 0 ? it.display ?? it.value : ""}</span>
          <div className="fit-bar" style={{ height: `${(it.value / max) * 100}%`, opacity: it.highlight ? 1 : 0.55 }} />
          <span className="fit-bar-lbl">{it.label}</span>
        </div>
      ))}
    </div>
    </div>
  );
}
