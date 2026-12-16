"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Minus, Pencil, Plus } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { Song } from "@/app/lib/chordPro";
import { sheetToSong } from "@/app/music/songwriter/song";
import { getCachedSheet } from "@/app/music/songwriter/offlineCache";
import type { LeadSheet } from "@/app/music/songwriter/shared";
import { useAutoscroll } from "@/app/music/songwriter/useAutoscroll";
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
        // Loaded only when recording a song, so the recorder alone doesn't carry the SDK.
        const { createClient } = await import("@/utils/backend/client");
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
        <Link data-track='recorder.song-panel.back-to-song' href={`/music/songwriter/${songId}/preview`}>
          <ArrowLeft className='h-4 w-4' />
          Back to song
        </Link>
      </Button>
      <Button asChild variant='primary' size='lg'>
        <Link data-track='recorder.song-panel.edit-song' href={`/music/songwriter/${songId}/edit`} data-testid='edit-song'>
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
  const inner = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  // What auto-scroll moves. On a wide screen the panel scrolls by itself
  // beside the controls; narrower it is part of the page, which scrolls as
  // one, so the page's own scroller is moved instead. Never one inside the other.
  const scroller = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const el = inner.current;
    if (!el) return;
    const wide = window.matchMedia("(min-width: 1024px)").matches;
    let target: HTMLElement | null = el;
    if (!wide) {
      target = el.parentElement;
      while (target && !/(auto|scroll)/.test(getComputedStyle(target).overflowY)) target = target.parentElement;
    }
    scroller.current = target ?? el;
  }, []);
  const { running, setRunning, speed, faster, slower } = useAutoscroll(scroller, content, songId);
  const [follow, setFollow] = useState(loadAutoscroll);

  useEffect(() => {
    if (recording && follow) {
      const box = scroller.current;
      const lyrics = inner.current;
      if (box && lyrics) {
        // Back to the first line: the panel's top, or where the lyrics start on the page.
        box.scrollTop =
          box === lyrics ? 0 : lyrics.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop - 8;
      }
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
      data-track-view='recorder.song-panel.lyrics'
      aria-label='Lyrics'
      className='flex min-h-0 flex-col rounded-lg border border-line-subtle bg-surface-raised lg:h-full'
    >
      <div className='flex shrink-0 flex-wrap items-center gap-2 border-b border-line-subtle px-4 py-2'>
        <h2 className='mr-auto text-15 font-semibold'>Lyrics</h2>
        <ToggleButton
          data-track='recorder.song-panel.scroll-the-lyrics-while'
          size='lg'
          pressed={follow}
          onClick={toggleFollow}
          title='Scroll the lyrics while a take records'
          data-testid='lyrics-autoscroll'
        >
          Auto-scroll
          {running && <span className='h-2 w-2 rounded-full bg-danger' aria-hidden />}
        </ToggleButton>
        <Button data-track='recorder.song-panel.scroll-slower' variant='secondary' size='icon-lg' onClick={slower} aria-label='Scroll slower' disabled={!follow}>
          <Minus className='h-4 w-4' />
        </Button>
        <span className='w-10 text-center text-13 tabular-nums text-ink-muted' title='Scroll speed, pixels per second'>
          {speed}
        </span>
        <Button data-track='recorder.song-panel.scroll-faster' variant='secondary' size='icon-lg' onClick={faster} aria-label='Scroll faster' disabled={!follow}>
          <Plus className='h-4 w-4' />
        </Button>
      </div>
      <div ref={inner} className='min-h-0 flex-1 px-4 py-4 lg:overflow-y-auto' data-testid='recording-lyrics'>
        <div ref={content}>
          {state.status === "loading" && <p className='text-ink-muted'>Loading…</p>}
          {state.status === "missing" && (
            <p className='text-ink-muted'>This song could not be loaded. Sign in, or check the link.</p>
          )}
          {song && <InlineSong song={song} />}
          {/* Room for the last line to scroll up to eye level. */}
          {song && <div className='h-[30vh]' aria-hidden />}
        </div>
      </div>
    </section>
  );
}

/**
 * The song with every chord inline, in brackets, exactly where it was written:
 * mid-word, at the end of a line, on a line of its own. A chords-above layout
 * has to guess a column for those; this reads the way the writer typed it.
 */
function InlineSong({ song }: { song: Song }) {
  return (
    <div className='flex flex-col gap-6 font-mono text-17 leading-relaxed' data-testid='inline-song'>
      {song.sections.map((section, si) => (
        <section data-track-view='recorder.song-panel.section' key={si} className='flex flex-col gap-1'>
          {(section.label || section.kind !== "other") && (
            <h3 className='mb-1 font-sans text-12 font-semibold uppercase tracking-[0.14em] text-ink-muted'>
              {section.label || section.kind}
            </h3>
          )}
          {section.lines.map((line, li) => {
            if (line.kind === "blank") return <div key={li} className='h-3' aria-hidden />;
            if (line.kind === "comment") {
              return (
                <p key={li} className='font-sans text-13 italic text-ink-muted'>
                  {line.text}
                </p>
              );
            }
            if (line.kind !== "lyric") return null;
            return (
              <p key={li} className='whitespace-pre-wrap break-words'>
                {line.segments.map((seg, i) => (
                  <span key={i}>
                    {seg.chord && <span className='font-semibold text-primary-text'>[{seg.chord}]</span>}
                    {seg.text}
                  </span>
                ))}
              </p>
            );
          })}
        </section>
      ))}
    </div>
  );
}
