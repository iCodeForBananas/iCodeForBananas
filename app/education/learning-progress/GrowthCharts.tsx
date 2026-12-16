"use client";

import { useState } from "react";
import type { GrowthPoint } from "@/app/education/space-math/lib/progressStore";

// Two small charts, one measure each (never two scales on one axis): skills
// mastered so far, and questions answered each day with the share right in
// the tooltip. One bar or point per day of practice, oldest on the left.

const W = 600;
const H = 140;
const PAD = { top: 12, right: 8, bottom: 22, left: 28 };
const plotW = W - PAD.left - PAD.right;
const plotH = H - PAD.top - PAD.bottom;

const shortDate = (day: string) =>
  new Date(`${day}T12:00:00`).toLocaleDateString(undefined, { month: "short", day: "numeric" });
const pct = (n: number | null) => (n === null ? "–" : `${Math.round(n * 100)}%`);

function Frame({
  title,
  max,
  points,
  hover,
  setHover,
  children,
  tip,
}: {
  title: string;
  max: number;
  points: GrowthPoint[];
  hover: number | null;
  setHover: (i: number | null) => void;
  children: React.ReactNode;
  tip: (p: GrowthPoint) => string;
}) {
  const step = plotW / points.length;
  const p = hover === null ? null : points[hover];
  return (
    <figure className='rounded-lg border border-line-subtle bg-surface-raised p-4 relative'>
      <figcaption className='text-sm font-bold mb-2'>{title}</figcaption>
      <svg viewBox={`0 0 ${W} ${H}`} className='w-full h-auto' role='img' aria-label={title}>
        {[0, max].map((v) => {
          const y = PAD.top + plotH - (v / max) * plotH;
          return (
            <g key={v}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y} y2={y} stroke='var(--ds-color-border-subtle)' />
              <text x={PAD.left - 6} y={y + 4} textAnchor='end' fontSize='11' fill='var(--ds-color-text-muted)'>
                {v}
              </text>
            </g>
          );
        })}
        {children}
        <text x={PAD.left} y={H - 4} fontSize='11' fill='var(--ds-color-text-muted)'>
          {shortDate(points[0].day)}
        </text>
        {points.length > 1 && (
          <text x={W - PAD.right} y={H - 4} textAnchor='end' fontSize='11' fill='var(--ds-color-text-muted)'>
            {shortDate(points[points.length - 1].day)}
          </text>
        )}
        {/* Hit targets: a full-height column per day, wider than any mark. */}
        {points.map((pt, i) => (
          <rect
            key={pt.day}
            x={PAD.left + i * step}
            y={PAD.top}
            width={step}
            height={plotH}
            fill='transparent'
            onPointerEnter={() => setHover(i)}
            onPointerLeave={() => setHover(null)}
          >
            <title>{tip(pt)}</title>
          </rect>
        ))}
      </svg>
      {p && (
        <div className='pointer-events-none absolute top-3 right-4 rounded-md bg-surface-base border border-line-subtle px-2 py-1 text-xs shadow-overlay'>
          {tip(p)}
        </div>
      )}
    </figure>
  );
}

export default function GrowthCharts({ points }: { points: GrowthPoint[] }) {
  const [hover, setHover] = useState<number | null>(null);
  if (points.length === 0) return null;
  const step = plotW / points.length;
  const x = (i: number) => PAD.left + i * step + step / 2;
  const masteredMax = Math.max(1, ...points.map((p) => p.masteredToDate));
  const qMax = Math.max(1, ...points.map((p) => p.questions));
  const yM = (v: number) => PAD.top + plotH - (v / masteredMax) * plotH;
  const yQ = (v: number) => PAD.top + plotH - (v / qMax) * plotH;
  const barW = Math.max(2, Math.min(28, step - 2));
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${x(i)},${yM(p.masteredToDate)}`).join(" ");

  return (
    <div className='grid md:grid-cols-2 gap-4 mb-6'>
      <Frame
        title='Skills mastered'
        max={masteredMax}
        points={points}
        hover={hover}
        setHover={setHover}
        tip={(p) => `${shortDate(p.day)}: ${p.masteredToDate} mastered`}
      >
        <path d={line} fill='none' stroke='var(--ds-color-primary-solid)' strokeWidth='2' strokeLinejoin='round' />
        {points.map((p, i) => (
          <circle
            key={p.day}
            cx={x(i)}
            cy={yM(p.masteredToDate)}
            r={hover === i ? 5 : 4}
            fill='var(--ds-color-primary-solid)'
            stroke='var(--ds-color-surface-raised)'
            strokeWidth='2'
          />
        ))}
      </Frame>
      <Frame
        title='Questions answered per day'
        max={qMax}
        points={points}
        hover={hover}
        setHover={setHover}
        tip={(p) => `${shortDate(p.day)}: ${p.questions} questions, ${pct(p.accuracy)} right`}
      >
        {points.map((p, i) => {
          const h = (p.questions / qMax) * plotH;
          const r = Math.min(4, barW / 2, h);
          const x0 = x(i) - barW / 2;
          const yTop = yQ(p.questions);
          const base = PAD.top + plotH;
          // Rounded at the data end only, square on the baseline.
          const d = `M${x0},${base} V${yTop + r} Q${x0},${yTop} ${x0 + r},${yTop} H${x0 + barW - r} Q${x0 + barW},${yTop} ${x0 + barW},${yTop + r} V${base} Z`;
          return <path key={p.day} d={d} fill='var(--ds-color-accent-solid)' opacity={hover === null || hover === i ? 1 : 0.55} />;
        })}
      </Frame>
    </div>
  );
}
