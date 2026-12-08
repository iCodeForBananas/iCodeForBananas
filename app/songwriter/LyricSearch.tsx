"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { cn } from "@/app/lib/utils";
import { searchLyrics, type SearchableSong } from "./lyricSearch";

const isMac = () => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/**
 * "Did I use that line somewhere else?" A search box over the lyrics of every
 * other song, chords ignored. Songs load the first time the box is used, so
 * opening the editor costs nothing extra. A match opens that song in a new
 * tab, so the one being written stays as it is.
 *
 * ⌘⇧F (Ctrl+Shift+F) jumps here, starting from whatever is selected in the
 * song.
 */
export default function LyricSearch({
  excludeId,
  loadSongs,
}: {
  excludeId?: string;
  loadSongs: () => Promise<SearchableSong[]>;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [songs, setSongs] = useState<SearchableSong[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = useRef<Promise<void> | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();

  const ensureLoaded = () => {
    loading.current ??= loadSongs()
      .then((s) => setSongs(s))
      .catch(() => {
        setFailed(true);
        loading.current = null;
      });
  };

  const results = useMemo(
    () => (songs ? searchLyrics(songs, query, { excludeId }) : []),
    [songs, query, excludeId]
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.shiftKey && (isMac() ? e.metaKey : e.ctrlKey) && e.key.toLowerCase() === "f")) return;
      e.preventDefault();
      const selected = window.getSelection()?.toString().replace(/\s+/g, " ").trim() ?? "";
      if (selected && selected.length <= 80) setQuery(selected);
      ensureLoaded();
      setOpen(true);
      inputRef.current?.focus();
      inputRef.current?.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    return () => document.removeEventListener("pointerdown", onDown);
  }, [open]);

  const q = query.trim();
  const showPanel = open && q.length >= 2;

  return (
    <div ref={rootRef} className='relative w-full sm:w-72'>
      <Search className='pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted' aria-hidden />
      <input
        ref={inputRef}
        type='search'
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => {
          ensureLoaded();
          setOpen(true);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            if (query) setQuery("");
            else inputRef.current?.blur();
            setOpen(false);
          }
        }}
        placeholder='Search lyrics in other songs'
        aria-label='Search lyrics in other songs'
        aria-controls={showPanel ? listId : undefined}
        title={`Search your other songs' lyrics (${isMac() ? "⌘⇧F" : "Ctrl+Shift+F"})`}
        className={cn(
          "h-11 w-full rounded-md border border-line-strong bg-surface-sunken pl-9 pr-9 text-15 text-ink-primary",
          "placeholder:text-ink-muted [&::-webkit-search-cancel-button]:hidden",
          "focus:outline-2 focus:outline-offset-1 focus:outline-primary-solid"
        )}
      />
      {query && (
        <button
          type='button'
          aria-label='Clear search'
          onClick={() => {
            setQuery("");
            inputRef.current?.focus();
          }}
          className='absolute right-2 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-ink-muted hover:bg-surface-overlay hover:text-ink-primary'
        >
          <X className='h-4 w-4' />
        </button>
      )}

      {showPanel && (
        <div
          id={listId}
          role='region'
          aria-label='Lyric matches'
          aria-live='polite'
          className='absolute right-0 top-full z-50 mt-1 max-h-[60vh] w-[min(28rem,calc(100vw-2rem))] overflow-y-auto rounded-lg border border-line-subtle bg-surface-overlay p-1 shadow-overlay'
        >
          {failed ? (
            <p className='px-3 py-2 text-13 text-danger'>Couldn&rsquo;t load your songs. Check your connection.</p>
          ) : !songs ? (
            <p className='px-3 py-2 text-13 text-ink-muted'>Loading your songs…</p>
          ) : results.length === 0 ? (
            <p className='px-3 py-2 text-13 text-ink-muted'>No other song has &ldquo;{q}&rdquo;.</p>
          ) : (
            <>
              <p className='px-3 pb-1 pt-2 text-12 text-ink-muted'>
                In {results.length} other song{results.length === 1 ? "" : "s"}
              </p>
              <ul>
                {results.map((song) => (
                  <li key={song.id}>
                    <a
                      href={`/songwriter/${song.id}/preview`}
                      target='_blank'
                      rel='noopener'
                      className='block rounded-md px-3 py-2 hover:bg-surface-raised focus-visible:bg-surface-raised focus-visible:outline-none'
                    >
                      <span className='flex items-baseline justify-between gap-3'>
                        <span className='truncate text-15 font-semibold text-ink-primary'>{song.title}</span>
                        {song.total > song.matches.length && (
                          <span className='shrink-0 text-12 text-ink-muted'>{song.total} lines</span>
                        )}
                      </span>
                      {song.matches.map((m, i) => (
                        <span key={i} className='mt-0.5 flex gap-2 text-13 text-ink-muted'>
                          {m.section && <span className='w-16 shrink-0 truncate text-12 leading-5'>{m.section}</span>}
                          <span className='min-w-0'>
                            {m.line.slice(0, m.start)}
                            <mark className='rounded-sm bg-primary-solid/20 px-0.5 text-ink-primary'>
                              {m.line.slice(m.start, m.end)}
                            </mark>
                            {m.line.slice(m.end)}
                          </span>
                        </span>
                      ))}
                    </a>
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
