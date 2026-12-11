"use client";

import { useMemo, useState } from "react";
import { ChevronRight, LogOut, Repeat, X } from "lucide-react";
import { actionDetail, bottlenecks, formatDuration, intentOf, LEFT, waitHistogram, type Intent, type Session } from "../_lib/journey";
import { cn } from "@/app/lib/utils";
import Bottlenecks from "./Bottlenecks";
import { intentColor } from "./intentColors";

const ROWS = 15;

/**
 * Where people get hung up. A bar per action: how long people sat after it
 * before doing anything else (solid to the median, faint out to the slowest
 * 10%). Pick an intention on the journey map to narrow it; pick an action
 * to see every wait after it and what people did next, and keep clicking
 * through what came next to walk the chain.
 */
export default function HangUps({
  sessions,
  byLabel,
  intent,
  action,
  onIntent,
  onAction,
}: {
  sessions: Session[];
  byLabel: boolean;
  intent: Intent | null;
  action: string | null;
  onIntent: (i: Intent | null) => void;
  onAction: (a: string | null) => void;
}) {
  const [asTable, setAsTable] = useState(false);
  const rows = useMemo(
    () => bottlenecks(sessions, byLabel, intent ? (e) => intentOf(e) === intent : undefined),
    [sessions, byLabel, intent],
  );
  const chart = useMemo(
    () =>
      rows
        .filter((r) => r.medianMs != null)
        .sort((a, b) => (b.medianMs ?? 0) - (a.medianMs ?? 0))
        .slice(0, ROWS),
    [rows],
  );
  const max = Math.max(1, ...chart.map((r) => r.p90Ms ?? 0));
  const detail = useMemo(() => (action ? actionDetail(sessions, action, byLabel) : null), [sessions, action, byLabel]);
  const detailIntent = action ? rows.find((r) => r.key === action)?.intent ?? intent : intent;

  return (
    <div>
      <div className='mb-3 flex flex-wrap items-center gap-1 text-13'>
        <Crumb data-track='analytics.hangups.crumb-all' current={!intent && !action} onClick={() => (onIntent(null), onAction(null))}>
          Everything
        </Crumb>
        {intent && (
          <>
            <ChevronRight className='h-3.5 w-3.5 text-ink-muted' aria-hidden />
            <Crumb data-track='analytics.hangups.crumb-intent' current={!action} onClick={() => onAction(null)}>
              <span className='mr-1.5 inline-block h-2.5 w-2.5 rounded-full' style={{ background: intentColor(intent) }} aria-hidden />
              {intent}
            </Crumb>
          </>
        )}
        {action && (
          <>
            <ChevronRight className='h-3.5 w-3.5 text-ink-muted' aria-hidden />
            <Crumb data-track='analytics.hangups.crumb-action' current onClick={() => {}}>
              <span className='font-mono'>{action}</span>
            </Crumb>
          </>
        )}
        <div className='ml-auto flex gap-1' role='group' aria-label='Show as'>
          {(["Chart", "Table"] as const).map((v) => (
            <button
              key={v}
              data-track='analytics.hangups.view'
              type='button'
              aria-pressed={(v === "Table") === asTable}
              onClick={() => setAsTable(v === "Table")}
              className={cn(
                "rounded-md border px-2 py-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus",
                (v === "Table") === asTable ? "border-line-strong bg-surface-overlay text-ink-primary" : "border-line-subtle text-ink-muted",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      {asTable ? (
        <Bottlenecks rows={rows.slice(0, 30)} />
      ) : !chart.length ? (
        <p className='text-13 text-ink-muted'>No waits to show{intent ? ` in ${intent}` : ""} yet.</p>
      ) : (
        <>
          <div className='mb-1 grid grid-cols-[minmax(0,16rem)_minmax(0,1fr)_7rem] gap-3 text-12 text-ink-muted'>
            <span>Action</span>
            <span>Time to next action · solid to the median, faint to the slowest 10%</span>
            <span className='text-right'>Times · loops</span>
          </div>
          <ul className='flex flex-col'>
            {chart.map((r) => {
              const selected = r.key === action;
              return (
                <li key={r.key}>
                  <button
                    data-track='analytics.hangups.action'
                    type='button'
                    aria-pressed={selected}
                    onClick={() => onAction(selected ? null : r.key)}
                    className={cn(
                      "grid w-full grid-cols-[minmax(0,16rem)_minmax(0,1fr)_7rem] items-center gap-3 rounded-md px-1 py-1 text-left text-13 hover:bg-surface-overlay focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus",
                      selected && "bg-surface-overlay ring-1 ring-line-strong",
                    )}
                  >
                    <span className='flex min-w-0 items-center gap-1.5'>
                      <span className='inline-block h-2.5 w-2.5 shrink-0 rounded-full' style={{ background: intentColor(r.intent) }} aria-hidden />
                      <span className={cn("truncate font-mono", r.key.startsWith("auto.") && "text-ink-muted")} title={`${r.key} · ${r.intent}`}>
                        {r.key}
                      </span>
                    </span>
                    <span className='relative flex h-5 items-center'>
                      <span
                        className='absolute inset-y-1 left-0 rounded-sm'
                        style={{ width: `${((r.p90Ms ?? 0) / max) * 100}%`, background: `color-mix(in oklch, ${intentColor(r.intent)} 25%, transparent)` }}
                        aria-hidden
                      />
                      <span className='absolute inset-y-0 left-0 rounded-sm' style={{ width: `max(3px, ${((r.medianMs ?? 0) / max) * 100}%)`, background: intentColor(r.intent) }} aria-hidden />
                      <span
                        className='absolute whitespace-nowrap rounded-sm bg-surface-raised px-1 tabular-nums'
                        style={{ left: `min(calc(${((r.p90Ms ?? 0) / max) * 100}% + 6px), calc(100% - 8.5rem))` }}
                      >
                        <span className='font-semibold'>{formatDuration(r.medianMs)}</span>
                        <span className='text-ink-muted'> · {formatDuration(r.p90Ms)}</span>
                      </span>
                    </span>
                    <span className='flex items-center justify-end gap-2 tabular-nums'>
                      {r.count}
                      {r.loopSessions > 0 && (
                        <span className='inline-flex items-center gap-0.5 font-semibold' title={`Clicked over and over in ${r.loopSessions} sessions`}>
                          <Repeat className='h-3.5 w-3.5' aria-hidden />
                          {r.loopSessions}
                        </span>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {!action && <p className='mt-2 text-12 text-ink-muted'>Pick an action to see every wait after it and what people did next.</p>}
        </>
      )}

      {detail && (
        <div className='mt-4 grid gap-6 border-t border-line-subtle pt-4 lg:grid-cols-2'>
          <div>
            <div className='mb-2 flex items-baseline justify-between gap-2'>
              <h3 className='text-15 font-semibold'>How long people waited after it</h3>
              <button data-track='analytics.hangups.close' type='button' aria-label='Close' onClick={() => onAction(null)} className='rounded-sm p-0.5 text-ink-muted hover:text-ink-primary'>
                <X className='h-4 w-4' aria-hidden />
              </button>
            </div>
            <Histogram waits={detail.waits} intent={detailIntent} />
          </div>
          <div>
            <h3 className='mb-2 text-15 font-semibold'>What they did next</h3>
            <ul className='flex flex-col gap-0.5'>
              {detail.next.slice(0, 10).map((n) => {
                const left = n.key === LEFT;
                return (
                  <li key={n.key}>
                    <button
                      data-track='analytics.hangups.next'
                      type='button'
                      disabled={left}
                      onClick={() => onAction(n.key)}
                      title={left ? "The session ended here" : `Follow the chain to ${n.key}`}
                      className='grid w-full grid-cols-[minmax(0,1fr)_6rem_3.5rem_4rem] items-center gap-2 rounded-md px-1 py-1 text-left text-13 enabled:hover:bg-surface-overlay focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus'
                    >
                      <span className={cn("flex min-w-0 items-center gap-1.5 truncate", left ? "font-semibold" : "font-mono")}>
                        {left && <LogOut className='h-3.5 w-3.5 shrink-0' aria-hidden />}
                        <span className='truncate'>{n.key}</span>
                      </span>
                      <span className='h-2 rounded-sm bg-surface-sunken'>
                        <span className='block h-full rounded-sm' style={{ width: `${n.share * 100}%`, background: left ? "var(--ds-color-text-muted)" : intentColor(detailIntent ?? "Other") }} />
                      </span>
                      <span className='text-right tabular-nums'>{Math.round(n.share * 100)}%</span>
                      <span className='text-right tabular-nums text-ink-muted'>{left ? "" : `after ${formatDuration(n.medianMs)}`}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className='mt-2 text-12 text-ink-muted'>Click one to follow the chain. {detail.count} times in all.</p>
          </div>
        </div>
      )}
    </div>
  );
}

function Crumb({ current, onClick, children, "data-track": track }: { current: boolean; onClick: () => void; children: React.ReactNode; "data-track": string }) {
  return (
    <button
      data-track={track}
      type='button'
      aria-current={current ? "location" : undefined}
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-md px-1.5 py-0.5 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-focus",
        current ? "font-semibold text-ink-primary" : "text-ink-muted hover:text-ink-primary",
      )}
    >
      {children}
    </button>
  );
}

function Histogram({ waits, intent }: { waits: number[]; intent: Intent | null }) {
  const bins = waitHistogram(waits);
  const max = Math.max(1, ...bins.map((b) => b.count));
  if (!waits.length) return <p className='text-13 text-ink-muted'>Nothing came after it: every session ended here.</p>;
  return (
    <div>
      <div className='flex h-36 items-end gap-[2px]' role='img' aria-label={bins.map((b) => `${b.label}: ${b.count}`).join(", ")}>
        {bins.map((b) => (
          <div key={b.label} className='flex h-full flex-1 flex-col items-center justify-end gap-1' title={`${b.label}: ${b.count}`}>
            <span className='text-12 tabular-nums text-ink-muted'>{b.count || ""}</span>
            <div className='w-full rounded-t-[4px]' style={{ height: `${(b.count / max) * 100}%`, minHeight: b.count ? 2 : 0, background: intentColor(intent ?? "Other") }} />
          </div>
        ))}
      </div>
      <div className='mt-1 flex gap-[2px] border-t border-line-subtle pt-1'>
        {bins.map((b) => (
          <span key={b.label} className='flex-1 text-center text-12 text-ink-muted'>
            {b.label}
          </span>
        ))}
      </div>
    </div>
  );
}
