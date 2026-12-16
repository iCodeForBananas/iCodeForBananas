"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Check, Mic, Pencil, Play, Plus, RotateCcw, X } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { cn } from "@/app/lib/utils";
import { STAGES, pipeline, type Stage } from "@/app/lib/songPath";
import { timeAgo } from "@/app/lib/timeAgo";
import { listTakes } from "@/app/music/recorder/takesStore";
import type { LeadSheet } from "@/app/music/songwriter/shared";
import SongPath from "./SongPath";

const PER_COLUMN = 5;

/**
 * A returning songwriter's songs as a line from idea to finished: what is
 * being written, what has a take, what is done. Each card offers the next
 * step, and a new song starts from the same four-step path a first visit gets.
 */
export default function Pipeline({
  sheets,
  onFinished,
}: {
  sheets: LeadSheet[];
  onFinished: (sheet: LeadSheet, finished: boolean) => void;
}) {
  const [takeCounts, setTakeCounts] = useState<Record<string, number>>({});
  const [starting, setStarting] = useState(false);

  useEffect(() => {
    listTakes()
      .then((takes) => {
        const counts: Record<string, number> = {};
        for (const t of takes) if (t.songId) counts[t.songId] = (counts[t.songId] ?? 0) + 1;
        setTakeCounts(counts);
      })
      .catch(() => {});
  }, []);

  const stages = useMemo(() => pipeline(sheets, takeCounts), [sheets, takeCounts]);

  return (
    <div className='flex flex-col gap-4' data-testid='pipeline'>
      <div className='flex flex-wrap items-end justify-between gap-3'>
        <div>
          <p className='font-display text-12 font-semibold uppercase tracking-[0.18em] text-primary-text'>Your pipeline</p>
          <h1 className='font-display text-32 font-semibold leading-tight tracking-tight'>Get the next song out</h1>
        </div>
        <Button data-track='song-path.pipeline.starting' variant={starting ? "secondary" : "primary"} size='lg' onClick={() => setStarting((s) => !s)} data-testid='pipeline-new'>
          {starting ? <X className='h-4 w-4' /> : <Plus className='h-4 w-4' />}
          {starting ? "Close" : "Start a new song"}
        </Button>
      </div>

      {starting && (
        <SongPath onDone={() => setStarting(false)} />
      )}

      <div className='grid gap-3 md:grid-cols-3'>
        {STAGES.map((stage, i) => {
          const songs = stages[stage.id];
          return (
            <section
              data-track-view='song-path.pipeline.stage'
              key={stage.id}
              aria-labelledby={`stage-${stage.id}`}
              className='flex min-w-0 flex-col rounded-lg border border-line-subtle bg-surface-raised'
              data-testid={`stage-${stage.id}`}
            >
              <div className='flex items-center gap-2 border-b border-line-subtle px-4 py-3'>
                <span className='flex h-6 w-6 items-center justify-center rounded-full bg-surface-overlay text-12 font-bold text-ink-muted'>
                  {i + 1}
                </span>
                <h2 id={`stage-${stage.id}`} className='text-15 font-semibold'>
                  {stage.label}
                </h2>
                <span className='text-13 text-ink-muted'>{songs.length}</span>
                {i < STAGES.length - 1 && <ArrowRight className='ml-auto hidden h-4 w-4 text-ink-muted md:block' aria-hidden />}
              </div>
              {songs.length === 0 ? (
                <p className='px-4 py-6 text-13 text-ink-muted'>{EMPTY[stage.id]}</p>
              ) : (
                <ul className='flex flex-col gap-2 p-2'>
                  {songs.slice(0, PER_COLUMN).map((s) => (
                    <SongCard key={s.id} sheet={s} stage={stage.id} takes={takeCounts[s.id] ?? 0} onFinished={onFinished} />
                  ))}
                  {songs.length > PER_COLUMN && (
                    <li>
                      <Link data-track='song-path.pipeline.more-in-songwriter' href='/music/songwriter' className='block px-2 py-2 text-13 font-medium text-primary-text'>
                        {songs.length - PER_COLUMN} more in Songwriter
                      </Link>
                    </li>
                  )}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <p className='text-12 text-ink-muted'>Takes are kept on the device that recorded them, so Recorded reflects this device.</p>
    </div>
  );
}

const EMPTY: Record<Stage, string> = {
  writing: "Nothing in progress. Start a new song above.",
  recorded: "Record a song to move it here.",
  finished: "Mark a recorded song finished when it's out.",
};

function SongCard({
  sheet,
  stage,
  takes,
  onFinished,
}: {
  sheet: LeadSheet;
  stage: Stage;
  takes: number;
  onFinished: (sheet: LeadSheet, finished: boolean) => void;
}) {
  const id = sheet.id;
  return (
    <li className='rounded-md border border-line-subtle bg-surface-base p-3' data-testid='pipeline-song'>
      <Link data-track='song-path.pipeline.songwriter' href={`/music/songwriter/${id}/preview`} className='block'>
        <p className='truncate text-15 font-semibold'>{sheet.title || "Untitled"}</p>
        <p className='mt-0.5 flex flex-wrap gap-x-2 text-12 text-ink-muted'>
          {sheet.key && <span>{sheet.key}</span>}
          {takes > 0 && (
            <span>
              {takes} {takes === 1 ? "take" : "takes"}
            </span>
          )}
          <span>{timeAgo(sheet.updated_at)}</span>
        </p>
      </Link>
      <div className='mt-2 flex flex-wrap gap-2'>
        {stage === "writing" && (
          <>
            <Action href={`/music/songwriter/${id}/edit`} icon={<Pencil className='h-4 w-4' />} label='Keep writing' />
            <Action href={`/music/recorder?song=${id}`} icon={<Mic className='h-4 w-4' />} label='Record' primary />
          </>
        )}
        {stage === "recorded" && (
          <>
            <Action href={`/music/songwriter/${id}/preview`} icon={<Play className='h-4 w-4' />} label='Listen' />
            <Button data-track='song-path.pipeline.mark-finished' variant='primary' size='md' className='min-h-10' onClick={() => onFinished(sheet, true)}>
              <Check className='h-4 w-4' />
              Mark finished
            </Button>
          </>
        )}
        {stage === "finished" && (
          <>
            <Action href={`/music/songwriter/${id}/preview`} icon={<Play className='h-4 w-4' />} label='Open' />
            <Button data-track='song-path.pipeline.reopen' variant='ghost' size='md' className='min-h-10' onClick={() => onFinished(sheet, false)}>
              <RotateCcw className='h-4 w-4' />
              Reopen
            </Button>
          </>
        )}
      </div>
    </li>
  );
}

function Action({ href, icon, label, primary }: { href: string; icon: React.ReactNode; label: string; primary?: boolean }) {
  return (
    <Button asChild variant={primary ? "primary" : "secondary"} size='md' className={cn("min-h-10")}>
      <Link data-track='song-path.pipeline.step-link' href={href}>
        {icon}
        {label}
      </Link>
    </Button>
  );
}
