"use client";

import { useMemo, useState } from "react";
import { formatDuration, intentFlow, type FlowLink, type FlowNode, type Intent, type Session } from "../_lib/journey";
import { intentColor } from "./intentColors";

const W = 1000;
const H = 340;
const NODE_W = 12;
const GAP = 10;
const LABEL_SPACE = 170;
const TOP = 8;

interface Placed extends FlowNode {
  x: number;
  y: number;
  h: number;
}

const nodeKey = (col: number, intent: string) => `${col}|${intent}`;

/**
 * The journey map: every session's intentions, step by step, as a flow.
 * Each column is a step; a bar's height is how many sessions were there; the
 * ribbons are where they went next. What's left of a bar's height without a
 * ribbon out is sessions that ended there.
 */
export default function JourneyMap({
  sessions,
  depth = 6,
  selected = null,
  onSelect,
}: {
  sessions: Session[];
  depth?: number;
  /** The intention picked for a closer look; its bars are outlined. */
  selected?: Intent | null;
  onSelect?: (intent: Intent | null) => void;
}) {
  const { nodes, links } = useMemo(() => intentFlow(sessions, depth), [sessions, depth]);
  const [active, setActive] = useState<string | null>(null);

  const layout = useMemo(() => {
    const cols = Math.max(1, ...nodes.map((n) => n.col + 1));
    const byCol: FlowNode[][] = Array.from({ length: cols }, () => []);
    for (const n of nodes) byCol[n.col].push(n);
    const maxTotal = Math.max(1, ...byCol.map((c) => c.reduce((a, n) => a + n.sessions, 0)));
    const maxCount = Math.max(...byCol.map((c) => c.length));
    const scale = (H - TOP * 2 - GAP * Math.max(0, maxCount - 1)) / maxTotal;
    const colX = (c: number) => (cols === 1 ? 0 : (c * (W - LABEL_SPACE - NODE_W)) / (cols - 1));
    const placed = new Map<string, Placed>();
    byCol.forEach((col, c) => {
      let y = TOP;
      for (const n of col) {
        const h = Math.max(2, n.sessions * scale);
        placed.set(nodeKey(c, n.intent), { ...n, x: colX(c), y, h });
        y += h + GAP;
      }
    });
    // Ribbons leave and arrive stacked in the order of the nodes they connect.
    const outY = new Map<string, number>();
    const inY = new Map<string, number>();
    const ribbons = [...links]
      .sort((a, b) => {
        const pa = placed.get(nodeKey(a.col + 1, a.to))!.y;
        const pb = placed.get(nodeKey(b.col + 1, b.to))!.y;
        return a.col - b.col || pa - pb;
      })
      .map((l) => {
        const from = placed.get(nodeKey(l.col, l.from))!;
        const to = placed.get(nodeKey(l.col + 1, l.to))!;
        const th = l.sessions * scale;
        const y0 = outY.get(nodeKey(l.col, l.from)) ?? from.y;
        outY.set(nodeKey(l.col, l.from), y0 + th);
        const y1 = inY.get(nodeKey(l.col + 1, l.to)) ?? to.y;
        inY.set(nodeKey(l.col + 1, l.to), y1 + th);
        const x0 = from.x + NODE_W;
        const x1 = to.x;
        const mx = (x0 + x1) / 2;
        const d = `M${x0},${y0} C${mx},${y0} ${mx},${y1} ${x1},${y1} L${x1},${y1 + th} C${mx},${y1 + th} ${mx},${y0 + th} ${x0},${y0 + th} Z`;
        return { link: l, d, from, to };
      });
    return { placed: [...placed.values()], ribbons, cols };
  }, [nodes, links]);

  if (!nodes.length) return null;

  const activeNode = active ? layout.placed.find((n) => nodeKey(n.col, n.intent) === active) : null;
  const touches = (l: FlowLink) => !active || nodeKey(l.col, l.from) === active || nodeKey(l.col + 1, l.to) === active;
  const outOf = (n: FlowNode) => links.filter((l) => l.col === n.col && l.from === n.intent);

  return (
    <div>
      <p className='mb-2 min-h-[1.25rem] text-13 text-ink-muted' aria-live='polite'>
        {activeNode ? (
          <>
            <span className='font-semibold text-ink-primary'>
              Step {activeNode.col + 1}: {activeNode.intent}
            </span>{" "}
            · {activeNode.sessions} sessions · median {formatDuration(activeNode.medianMs)} here · {activeNode.ended} ended here
            {outOf(activeNode).length > 0 && <> · then {outOf(activeNode).map((l) => `${l.to} (${l.sessions})`).join(", ")}</>}
          </>
        ) : (
          "Point at a step to see where its sessions went next; click it to see which actions held people up there."
        )}
      </p>
      <div className='overflow-x-auto'>
        <svg viewBox={`0 0 ${W} ${H}`} className='h-auto w-full min-w-[640px]' role='img' aria-label='Journey map: sessions by intention, step by step'>
          {layout.ribbons.map(({ link, d, from }) => (
            <path
              key={`${link.col}|${link.from}|${link.to}`}
              d={d}
              fill={intentColor(from.intent)}
              opacity={touches(link) ? (active ? 0.55 : 0.28) : 0.06}
              className='transition-opacity motion-reduce:transition-none'
            >
              <title>
                {link.from} → {link.to}: {link.sessions} sessions
              </title>
            </path>
          ))}
          {layout.placed.map((n) => {
            const k = nodeKey(n.col, n.intent);
            return (
              <g
                key={k}
                data-track='analytics.journey-map.step'
                tabIndex={0}
                role='button'
                aria-label={`Step ${n.col + 1}: ${n.intent}, ${n.sessions} sessions, median ${formatDuration(n.medianMs)}`}
                onMouseEnter={() => setActive(k)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(k)}
                onBlur={() => setActive(null)}
                onClick={() => onSelect?.(selected === n.intent ? null : n.intent)}
                onKeyDown={(e) => {
                  if (e.key !== "Enter" && e.key !== " ") return;
                  e.preventDefault();
                  onSelect?.(selected === n.intent ? null : n.intent);
                }}
                aria-pressed={selected === n.intent}
                className='cursor-pointer outline-none'
              >
                {/* A hit target wider than the bar. */}
                <rect x={n.x - 4} y={n.y - 2} width={NODE_W + 8} height={n.h + 4} fill='transparent' />
                <rect x={n.x} y={n.y} width={NODE_W} height={n.h} rx={3} fill={intentColor(n.intent)} stroke={active === k || selected === n.intent ? "var(--ds-color-text-primary)" : "none"} strokeWidth={2} />
                {n.h >= 14 && (
                  // A halo in the card's color keeps labels readable over ribbons.
                  <text
                    x={n.x + NODE_W + 6}
                    y={n.y + 12}
                    fontSize={13}
                    fill='var(--ds-color-text-primary)'
                    stroke='var(--ds-color-surface-raised)'
                    strokeWidth={4}
                    strokeLinejoin='round'
                    paintOrder='stroke'
                  >
                    {n.intent}
                    <tspan {...(n.h >= 34 ? { x: n.x + NODE_W + 6, dy: 16 } : { dx: 6 })} fill='var(--ds-color-text-muted)'>
                      {n.sessions} · {formatDuration(n.medianMs)}
                    </tspan>
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
