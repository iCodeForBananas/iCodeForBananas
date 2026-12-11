"use client";

import { Repeat } from "lucide-react";
import { formatDuration, type Bottleneck } from "../_lib/journey";
import { cn } from "@/app/lib/utils";
import { intentColor } from "./intentColors";

/**
 * Where time goes: each action, with how long people waited after it before
 * doing anything else. A long wait on a song people came to play is the
 * point; a long wait in sign in or editing is friction. Loops are actions
 * clicked over and over (drums open, close, open...).
 */
export default function Bottlenecks({ rows }: { rows: Bottleneck[] }) {
  const max = Math.max(1, ...rows.map((r) => r.totalMs));
  return (
    <div className='overflow-x-auto'>
      <table className='w-full min-w-[44rem] text-13'>
        <thead className='text-left text-12 text-ink-muted'>
          <tr>
            <th className='pb-2 font-medium'>Action</th>
            <th className='pb-2 font-medium'>Intention</th>
            <th className='pb-2 text-right font-medium'>Times</th>
            <th className='pb-2 text-right font-medium'>Median wait</th>
            <th className='pb-2 text-right font-medium'>Slowest 10%</th>
            <th className='w-40 pb-2 pl-3 font-medium'>Total wait</th>
            <th className='pb-2 text-right font-medium'>In a loop</th>
            <th className='pb-2 text-right font-medium'>Last action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className='border-t border-line-subtle'>
              <td className={cn("max-w-[18rem] truncate py-1.5 pr-2 font-mono", r.key.startsWith("auto.") && "text-ink-muted")} title={r.key}>
                {r.key}
              </td>
              <td className='whitespace-nowrap py-1.5 pr-2'>
                <span className='mr-1.5 inline-block h-2.5 w-2.5 rounded-full align-middle' style={{ background: intentColor(r.intent) }} aria-hidden />
                {r.intent}
              </td>
              <td className='py-1.5 text-right tabular-nums'>{r.count}</td>
              <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.medianMs)}</td>
              <td className='py-1.5 text-right tabular-nums'>{formatDuration(r.p90Ms)}</td>
              <td className='py-1.5 pl-3'>
                <div className='flex items-center gap-2'>
                  <div className='h-2.5 flex-1 rounded-sm bg-surface-sunken'>
                    <div className='h-full rounded-sm' style={{ width: `${(r.totalMs / max) * 100}%`, background: intentColor(r.intent) }} />
                  </div>
                  <span className='w-14 text-right tabular-nums'>{formatDuration(r.totalMs)}</span>
                </div>
              </td>
              <td className='py-1.5 text-right tabular-nums'>
                {r.loopSessions ? (
                  <span className='inline-flex items-center gap-1 font-semibold text-ink-primary' title={`Part of a repeat or toggle loop in ${r.loopSessions} sessions`}>
                    <Repeat className='h-3.5 w-3.5' aria-hidden /> {r.loopSessions}
                  </span>
                ) : (
                  <span className='text-ink-muted'>–</span>
                )}
              </td>
              <td className='py-1.5 text-right tabular-nums'>{r.exits || <span className='text-ink-muted'>–</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
