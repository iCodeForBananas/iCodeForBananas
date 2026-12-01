"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Minus, Pencil, Plus } from "lucide-react";
import { createClient } from "@/utils/supabase/client";
import { Button } from "@/app/components/ui/button";
import { ChordProSong } from "@/app/songwriter/ChordProSong";
import { sheetToSong } from "@/app/songwriter/song";
import { getCachedSheet } from "@/app/songwriter/offlineCache";
import type { LeadSheet } from "@/app/songwriter/shared";
import { useAutoscroll } from "@/app/songwriter/useAutoscroll";
import { ToggleButton } from "@/app/components/ui/toggle-button";

const AUTOSCROLL_KEY = "recorder-autoscroll";

function loadAutoscroll(): boolean {
  try {
    return localStorage.getItem(AUTOSCROLL_KEY) !== "false";
  } catch {
    return true;
  }
}

export type SongState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "ready"; sheet: LeadSheet };

/** The song being recorded: from the server, or this device's offline copy. */
export function useRecordingSong(songId: string | undefined): SongState | null {
  const [state, setState] = useState<SongState>({ status: "loading" });

  useEffect(() => {
    if (!songId) return;
    let cancelled = false;
    (async () => {
      let sheet: LeadSheet | null = null;
      try {
        const sb = createClient();
        if (sb) {
          const { data } = await sb.from("lead_sheets").select("*").eq("id", songId).maybeSingle();
          sheet = (data as LeadSheet | null) ?? null;
        }
      } catch {
        // Offline: fall through to the cached copy.
      }
      if (!sheet) sheet = await getCachedSheet(songId).catch(() => null);
      if (!cancelled) setState(sheet ? { status: "ready", sheet } : { status: "missing" });
    })();
    return () => {
      cancelled = true;
    };
  }, [songId]);

  return songId ? state : null;
}

/** Across the top while recording a song: what it is, and the way to its editor. */
export function SongBar({ songId, state }: { songId: string; state: SongState }) {
  const title = state.status === "ready" ? state.sheet.title || "Untitled" : state.status === "missing" ? "Song not found" : "Loading song…";
  return (
    <div className='flex flex-wrap items-center gap-3 rounded-lg border border-line-subtle bg-surface-raised px-4 py-3'>
      <div className='min-w-0 flex-1'>
        <p className='text-12 font-semibold uppercase tracking-[0.14em] text-primary-text'>Recording</p>
        <p className='truncate font-display text-20 font-semibold' data-testid='recording-song-title'>
          {title}
        </p>
      </div>
      <Button asChild variant='secondary' size='lg'>
        <Link href={`/songwriter/${songId}/preview`}>
          <ArrowLeft className='h-4 w-4' />
          Back to song
        </Link>
      </Button>
      <Button asChild variant='primary' size='lg'>
        <Link href={`/songwriter/${songId}/edit`} data-testid='edit-song'>
          <Pencil className='h-4 w-4' />
          Edit song
        </Link>
      </Button>
    </div>
  );
}

/**
 * The words and chords to read from while the take runs. With auto-scroll on,
 * starting a take goes back to the top and scrolls at the song's own speed
 * (the one the performance view uses); stopping the take stops the scroll.
 */
export function LyricsPanel({ state, songId, recording }: { state: SongState; songId: string; recording: boolean }) {
  const song = useMemo(() => (state.status === "ready" ? sheetToSong(state.sheet) : null), [state]);
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const { running, setRunning, speed, faster, slower } = useAutoscroll(scroller, content, songId);
  const [follow, setFollow] = useState(loadAutoscroll);

  useEffect(() => {
    if (recording && follow) {
      if (scroller.current) scroller.current.scrollTop = 0;
      setRunning(true);
    } else {
      setRunning(false);
    }
  }, [recording, follow, setRunning]);

  const toggleFollow = () => {
    const next = !follow;
    setFollow(next);
    try {
      localStorage.setItem(AUTOSCROLL_KEY, String(next));
    } catch {
      // Storage blocked: the choice lasts for this page.
    }
  };

  return (
    <section
      aria-label='Lyrics'
      className='flex max-h-[70dvh] min-h-0 flex-col rounded-lg border border-line-subtle bg-surface-raised lg:max-h-[calc(100dvh-8rem)]'
    >
      <div className='flex shrink-0 flex-wrap items-center gap-2 border-b border-line-subtle px-4 py-2'>
        <h2 className='mr-auto text-15 font-semibold'>Lyrics</h2>
        <ToggleButton
          size='lg'
          pressed={follow}
          onClick={toggleFollow}
          title='Scroll the lyrics while a take records'
          data-testid='lyrics-autoscroll'
        >
          Auto-scroll
          {running && <span className='h-2 w-2 rounded-full bg-danger' aria-hidden />}
        </ToggleButton>
        <Button variant='secondary' size='icon-lg' onClick={slower} aria-label='Scroll slower' disabled={!follow}>
          <Minus className='h-4 w-4' />
        </Button>
        <span className='w-10 text-center text-13 tabular-nums text-ink-muted' title='Scroll speed, pixels per second'>
          {speed}
        </span>
        <Button variant='secondary' size='icon-lg' onClick={faster} aria-label='Scroll faster' disabled={!follow}>
          <Plus className='h-4 w-4' />
        </Button>
      </div>
      <div ref={scroller} className='min-h-0 flex-1 overflow-y-auto px-4 py-4' data-testid='recording-lyrics'>
        <div ref={content}>
          {state.status === "loading" && <p className='text-ink-muted'>Loading…</p>}
          {state.status === "missing" && (
            <p className='text-ink-muted'>This song could not be loaded. Sign in, or check the link.</p>
          )}
          {song && <ChordProSong song={song} />}
          {/* Room for the last line to scroll up to eye level. */}
          {song && <div className='h-[30vh]' aria-hidden />}
        </div>
      </div>
    </section>
  );
}
