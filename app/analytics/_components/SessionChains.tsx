"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ChevronRight, Repeat } from "lucide-react";
import { chainOf, formatDuration, isLoop, type ChainStep, type Session } from "../_lib/journey";
import { cn } from "@/app/lib/utils";
import { intentColor } from "./intentColors";

type Sort = "newest" | "longest" | "loops";

/** A wait counts as slow past this, and past the slowest 10% of waits after the same action. */
const SLOW_FLOOR_MS = 5_000;

const stepName = (s: ChainStep) => (s.kind === "toggle" ? s.keys.join(" ⇄ ") : s.keys[0]);

/**
 * Each session as a chain of steps, drawn as a strip: one segment per step,
 * as wide as the time spent on it (square-root scale, so a long read doesn't
 * squash every click to nothing), in the step's intention color. Loops are
 * hatched. Open a session for the full chain with each wait measured.
 */
export default function SessionChains({ sessions, byLabel, slowAfter }: { sessions: Session[]; byLabel: boolean; slowAfter: Map<string, number> }) {
  const [sort, setSort] = useState<Sort>("newest");
  const [open, setOpen] = useState<string | null>(null);
  const chains = useMemo(() => sessions.map((s) => ({ s, chain: chainOf(s, byLabel) })), [sessions, byLabel]);
  const sorted = useMemo(() => {
    const loops = (c: ChainStep[]) => c.filter(isLoop).length;
    const list = [...chains];
    if (sort === "longest") list.sort((a, b) => b.s.end - b.s.start - (a.s.end - a.s.start));
    if (sort === "loops") list.sort((a, b) => loops(b.chain) - loops(a.chain) || b.s.start - a.s.start);
    return list.slice(0, 40);
  }, [chains, sort]);

  return (
    <div>
      <div className='mb-3 flex flex-wrap items-center gap-2 text-13 text-ink-muted'>
        Order by
        {(
          [
            ["newest", "Newest"],
            ["longest", "Longest"],
            ["loops", "Most loops"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            data-track='analytics.chains.sort'
            type='button'
            aria-pressed={sort === id}
            onClick={() => setSort(id)}
            className={cn(
              "rounded-md border px-2 py-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus",
              sort === id ? "border-line-strong bg-surface-overlay text-ink-primary" : "border-line-subtle",
            )}
          >
            {label}
          </button>
        ))}
        <span className='ml-auto text-12'>Width is time spent (√ scale) · hatched = repeated clicks</span>
      </div>
      <ul className='flex flex-col divide-y divide-line-subtle'>
        {sorted.map(({ s, chain }) => {
          const isOpen = open === s.id;
          const loopCount = chain.filter(isLoop).length;
          return (
            <li key={s.id} className='py-2'>
              <button
                data-track='analytics.chains.toggle'
                type='button'
                aria-expanded={isOpen}
                onClick={() => setOpen(isOpen ? null : s.id)}
                className='flex w-full flex-col gap-1.5 rounded-sm text-left focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
              >
                <span className='flex items-center gap-2 text-13'>
                  <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform motion-reduce:transition-none", isOpen && "rotate-90")} aria-hidden />
                  <span className='tabular-nums'>{new Date(s.start).toLocaleString()}</span>
                  <span className='text-ink-muted'>
                    · {chain.length} steps · {formatDuration(s.end - s.start)}
                  </span>
                  {loopCount > 0 && (
                    <span className='inline-flex items-center gap-1 rounded-sm bg-surface-sunken px-1.5 text-12 font-semibold'>
                      <Repeat className='h-3 w-3' aria-hidden /> {loopCount} {loopCount === 1 ? "loop" : "loops"}
                    </span>
                  )}
                </span>
                <Strip chain={chain} />
              </button>
              {isOpen && <ChainDetail chain={chain} start={s.start} slowAfter={slowAfter} />}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function Strip({ chain }: { chain: ChainStep[] }) {
  return (
    <span className='flex h-6 w-full gap-[2px] overflow-hidden rounded-sm' aria-hidden>
      {chain.map((step, i) => {
        const ms = step.end - step.start;
        return (
          <span
            key={i}
            title={`${stepName(step)}${step.count > 1 ? ` ×${step.count}` : ""} · ${step.intent} · ${formatDuration(ms)}`}
            className='flex min-w-[6px] items-center overflow-hidden rounded-[3px] px-0.5 text-12 font-semibold'
            style={{
              flexGrow: Math.sqrt(Math.max(ms, 0) / 1000) + 0.4,
              flexBasis: 0,
              background: isLoop(step)
                ? `repeating-linear-gradient(45deg, ${intentColor(step.intent)} 0 4px, color-mix(in oklch, ${intentColor(step.intent)} 55%, black) 4px 8px)`
                : intentColor(step.intent),
            }}
          >
            {isLoop(step) && <span className='truncate rounded-sm bg-surface-raised px-1 leading-4 text-ink-primary'>×{step.count}</span>}
          </span>
        );
      })}
    </span>
  );
}

function ChainDetail({ chain, start, slowAfter }: { chain: ChainStep[]; start: number; slowAfter: Map<string, number> }) {
  const max = Math.max(1, ...chain.map((c) => c.end - c.start));
  return (
    <ol className='mt-2 ml-6 flex flex-col border-l-2 border-line-subtle'>
      {chain.map((step, i) => {
        const ms = step.end - step.start;
        const last = i === chain.length - 1;
        const p90 = slowAfter.get(step.keys[step.keys.length - 1]);
        const slow = !last && ms > SLOW_FLOOR_MS && p90 != null && ms >= p90;
        return (
          <li key={i} className='relative grid grid-cols-[4.5rem_minmax(0,1fr)_minmax(6rem,14rem)] items-center gap-3 py-1 pl-4 text-13'>
            <span className='absolute -left-[7px] top-1/2 h-3 w-3 -translate-y-1/2 rounded-full border-2 border-surface-raised' style={{ background: intentColor(step.intent) }} aria-hidden />
            <span className='text-right tabular-nums text-ink-muted'>+{formatDuration(step.start - start)}</span>
            <span className='flex min-w-0 items-center gap-2'>
              <span className='truncate font-mono' title={stepName(step)}>
                {stepName(step)}
              </span>
              {step.count > 1 && (
                <span className={cn("shrink-0 rounded-sm px-1.5 text-12 font-semibold", isLoop(step) ? "bg-surface-sunken text-ink-primary" : "text-ink-muted")}>
                  {isLoop(step) && <Repeat className='mr-0.5 inline h-3 w-3' aria-hidden />}×{step.count}
                </span>
              )}
              <span className='shrink-0 text-12 text-ink-muted'>{step.intent}</span>
            </span>
            <span className='flex items-center gap-2'>
              <span className='h-2 flex-1 rounded-sm bg-surface-sunken'>
                <span className='block h-full rounded-sm' style={{ width: `${(ms / max) * 100}%`, background: intentColor(step.intent) }} />
              </span>
              <span className={cn("w-16 text-right tabular-nums", slow && "font-semibold text-ink-primary")}>{last ? "end" : formatDuration(ms)}</span>
              {slow ? (
                <AlertTriangle className='h-3.5 w-3.5 shrink-0 text-danger' aria-label='Slower than 90% of waits after this action' />
              ) : (
                <span className='w-3.5 shrink-0' />
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
