"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CopyCheck } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { duplicateLyrics, type DuplicateLine, type SearchableSong } from "./lyricSearch";

/**
 * "Did I use that line somewhere else?" One button: it reads the song being
 * written and lists every line another song already has, word for word.
 * Songs load when it is pressed, so opening the editor costs nothing extra,
 * and each press looks again at the song as it stands. A match opens that
 * song in a new tab, so the one being written stays as it is.
 */
export default function DuplicateLyrics({
  text,
  excludeId,
  loadSongs,
}: {
  /** The song as it is in the editor right now. */
  text: string;
  excludeId?: string;
  loadSongs: () => Promise<SearchableSong[]>;
}) {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"loading" | "failed" | DuplicateLine[]>("loading");
  const rootRef = useRef<HTMLDivElement>(null);
  const run = useRef(0);
  const listId = useId();

  const check = () => {
    const mine = ++run.current;
    setState("loading");
    setOpen(true);
    loadSongs()
      .then((songs) => {
        if (run.current === mine) setState(duplicateLyrics(text, songs, { excludeId }));
      })
      .catch(() => {
        if (run.current === mine) setState("failed");
      });
  };

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={rootRef} className='relative'>
      <Button
        data-track='songwriter.duplicate-lyrics.look-for-lines-in-this'
        variant='secondary'
        size='lg'
        onClick={check}
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        title='Look for lines in this song that another of your songs already has'
        data-testid='duplicate-lyrics'
      >
        <CopyCheck className='h-4 w-4' />
        Find duplicate lyrics
      </Button>

      {open && (
        <div
          data-track-view='songwriter.duplicate-lyrics.duplicate-lyrics'
          id={listId}
          role='region'
          aria-label='Duplicate lyrics'
          aria-live='polite'
          data-testid='duplicate-lyrics-panel'
          className='absolute right-0 top-full z-50 mt-1 max-h-[60vh] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line-subtle bg-surface-overlay p-1 shadow-overlay'
        >
          {state === "failed" ? (
            <p className='px-3 py-2 text-13 text-danger'>Couldn&rsquo;t load your songs. Check your connection.</p>
          ) : state === "loading" ? (
            <p className='px-3 py-2 text-13 text-ink-muted'>Checking your other songs…</p>
          ) : state.length === 0 ? (
            <p className='px-3 py-2 text-13 text-ink-muted'>No line in this song is in another of your songs.</p>
          ) : (
            <>
              <p className='px-3 pb-1 pt-2 text-12 text-ink-muted'>
                {state.length} line{state.length === 1 ? "" : "s"} already in another song
              </p>
              <ul>
                {state.map((dup) => (
                  <li key={dup.line} className='px-3 py-2'>
                    <p className='text-15 font-semibold text-ink-primary'>{dup.line}</p>
                    <ul className='mt-0.5'>
                      {dup.songs.map((song) => (
                        <li key={song.id}>
                          <a
                            data-track='songwriter.duplicate-lyrics.songwriter'
                            href={`/music/songwriter/${song.id}/preview`}
                            target='_blank'
                            rel='noopener'
                            className='-mx-1 flex gap-2 rounded px-1 text-13 text-ink-muted hover:bg-surface-raised hover:text-ink-primary focus-visible:bg-surface-raised focus-visible:outline-none'
                          >
                            <span className='min-w-0 truncate underline'>{song.title}</span>
                            {song.section && <span className='shrink-0 text-12 leading-5'>{song.section}</span>}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}
