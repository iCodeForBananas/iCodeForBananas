"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Mic, Play, RotateCcw, Save, Square, Trash2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import { cn } from "@/app/lib/utils";
import { useAuth } from "@/app/hooks/useAuth";
import { track } from "@/app/lib/analytics";
import { FEELINGS, PROGRESSIONS, basicFeeling, type FeelingProgression } from "@/app/lib/progressionCatalog";
import { chordsInKey, keyLabel, progressionsFor, verseText } from "@/app/lib/songPath";
import { updateGuitarSettings, useGuitarSettings } from "@/app/lib/guitarSettings";
import { insertSheet } from "@/app/music/songwriter/useLibrary";
import { defaultSectionsWithVerse } from "@/app/music/songwriter/defaultTemplate";
import { saveTake } from "@/app/music/recorder/takesStore";
import { formatDuration } from "@/app/music/recorder/wav";
import { playChords } from "./playChords";
import { useSketchRecorder } from "./useSketchRecorder";
import PathPreview from "./PathPreview";

const ROOTS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const DRAFT_KEY = "song-path-draft";

interface Draft {
  feeling: string | null;
  progression: string | null;
  title: string;
  lyrics: string;
  /** Chords moved by hand, by the line's text; see verseText. */
  placements: Record<string, number[]>;
}

const EMPTY: Draft = { feeling: null, progression: null, title: "", lyrics: "", placements: {} };

function loadDraft(): Draft {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return EMPTY;
    const saved = { ...EMPTY, ...(JSON.parse(raw) as Partial<Draft>) };
    // A draft saved under one of the older, finer feelings keeps its place.
    return { ...saved, feeling: saved.feeling ? basicFeeling(saved.feeling) : null };
  } catch {
    return EMPTY;
  }
}

/**
 * Four steps from nothing to a song with a take: pick a feeling, take a
 * progression for it (and hear it), write a line over it, record yourself.
 * Saving makes it a Songwriter song with the take attached. Everything but the
 * save works signed out, and the draft survives a reload or a trip to sign up.
 */
export default function SongPath({ onDone }: { onDone?: () => void } = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const { rootNote, useFlats } = useGuitarSettings();
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the draft lives in localStorage, read once on mount
    setDraft(loadDraft());
    setHydrated(true);
  }, []);
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    } catch {
      // Storage blocked: the draft lasts for this page.
    }
  }, [draft, hydrated]);

  const update = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const options = useMemo(
    () => (draft.feeling ? progressionsFor(PROGRESSIONS, draft.feeling) : []),
    [draft.feeling]
  );
  const progression: FeelingProgression | undefined = options.find((p) => p.name === draft.progression);
  const chords = useMemo(
    () => (progression ? chordsInKey(progression.pattern, rootNote, useFlats) : []),
    [progression, rootNote, useFlats]
  );
  const symbols = chords.map((c) => c.symbol);
  const text = progression ? verseText(draft.lyrics, symbols, draft.placements) : "";

  // Hear it
  const [playingIdx, setPlayingIdx] = useState<number | null>(null);
  const stopPlay = useRef<(() => void) | null>(null);
  const hear = (p: FeelingProgression) => {
    stopPlay.current?.();
    if (playingIdx !== null && draft.progression === p.name) {
      stopPlay.current = null;
      return;
    }
    update({ progression: p.name });
    const cs = chordsInKey(p.pattern, rootNote, useFlats);
    const seconds = p.energy === "high" ? 1.1 : p.energy === "low" ? 1.9 : 1.5;
    stopPlay.current = playChords(cs, seconds, setPlayingIdx, () => {
      setPlayingIdx(null);
      stopPlay.current = null;
    });
  };
  useEffect(() => () => stopPlay.current?.(), []);

  // Record
  const rec = useSketchRecorder();

  // Save
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const title = draft.title.trim() || progression?.name || "New song";
  const save = async () => {
    if (!user || !progression) return;
    setSaving(true);
    setSaveError(null);
    const id = await insertSheet(
      user.id,
      {
        title,
        key: keyLabel(progression.pattern, rootNote),
        general_notes: `${progression.name} (${progression.pattern}), ${FEELINGS.find((f) => f.id === progression.feeling)?.label ?? ""}`,
        sections: defaultSectionsWithVerse(text),
      },
      "home-path"
    ).catch(() => null);
    if (!id) {
      setSaving(false);
      setSaveError("Could not save the song. Check your connection and try again.");
      return;
    }
    if (rec.sketch) {
      await saveTake({
        id: crypto.randomUUID(),
        name: `${title} · Sketch`,
        createdAt: Date.now(),
        durationSec: rec.sketch.durationSec,
        sampleRate: 0,
        bitDepth: 0,
        files: [{ label: "Sketch", blob: rec.sketch.blob }],
        songId: id,
      }).catch(() => {});
    }
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {}
    track("song_path_saved", { with_take: !!rec.sketch });
    onDone?.();
    router.push(`/music/songwriter/${id}/preview`);
  };

  const reset = () => {
    stopPlay.current?.();
    rec.discard();
    setDraft(EMPTY);
  };

  const step2 = !!draft.feeling;
  const step3 = !!progression;

  return (
    <ol className='flex flex-col gap-3' data-testid='song-path'>
      {/* 1 · Feeling */}
      <Step n={1} title='Pick a feeling' done={step2} active>
        <div className='flex flex-wrap gap-2' role='group' aria-label='Feeling'>
          {FEELINGS.map((f) => (
            <button
              data-track='song-path.update'
              key={f.id}
              type='button'
              aria-pressed={draft.feeling === f.id}
              title={f.blurb}
              onClick={() => update({ feeling: f.id, progression: null })}
              className={cn(
                "min-h-11 rounded-full border px-4 text-15 transition-colors duration-120 ease-ui motion-reduce:transition-none",
                draft.feeling === f.id
                  ? "border-primary-solid bg-primary-solid text-ink-on-primary"
                  : "border-line-subtle text-ink-primary hover:bg-surface-overlay"
              )}
            >
              {f.label.split(" / ")[0]}
            </button>
          ))}
        </div>
      </Step>

      {/* 2 · Progression */}
      <Step n={2} title='Choose its chords' done={step3} active={step2}>
        {step2 && (
          <>
            <div className='mb-3 flex flex-wrap items-center gap-2'>
              <label className='flex items-center gap-2 text-13 text-ink-muted'>
                Key
                <select
                  data-track='song-path.key'
                  value={ROOTS.includes(rootNote) ? rootNote : rootNote}
                  onChange={(e) => updateGuitarSettings({ rootNote: e.target.value })}
                  className='h-11 rounded-md border border-line-subtle bg-surface-raised px-3 text-15 text-ink-primary'
                  aria-label='Key'
                >
                  {(ROOTS.includes(rootNote) ? ROOTS : [rootNote, ...ROOTS]).map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className='grid gap-2 sm:grid-cols-3'>
              {options.map((p) => {
                const cs = chordsInKey(p.pattern, rootNote, useFlats);
                const chosen = draft.progression === p.name;
                return (
                  <div
                    key={p.name}
                    className={cn(
                      "flex flex-col gap-2 rounded-lg border p-3",
                      chosen ? "border-primary-solid bg-primary-solid/10" : "border-line-subtle bg-surface-raised"
                    )}
                  >
                    <button
                      data-track='song-path.update-2'
                      type='button'
                      onClick={() => update({ progression: p.name })}
                      aria-pressed={chosen}
                      className='flex flex-col items-start gap-1 text-left'
                      data-testid='path-progression'
                    >
                      <span className='flex items-center gap-1.5 text-15 font-semibold'>
                        {chosen && <Check className='h-4 w-4 text-primary-text' />}
                        {p.name}
                      </span>
                      <span className='text-12 text-ink-muted'>{p.style}</span>
                      <span className='mt-1 flex flex-wrap gap-1'>
                        {cs.map((c, i) => (
                          <span
                            key={i}
                            className={cn(
                              "rounded-sm px-1.5 py-0.5 font-mono text-13 font-semibold transition-colors",
                              chosen && playingIdx === i
                                ? "bg-primary-solid text-ink-on-primary"
                                : "bg-surface-overlay text-primary-text"
                            )}
                          >
                            {c.symbol}
                          </span>
                        ))}
                      </span>
                    </button>
                    <Button data-track='song-path.hear' variant='secondary' size='lg' onClick={() => hear(p)} className='mt-auto'>
                      {chosen && playingIdx !== null ? <Square className='h-4 w-4' /> : <Play className='h-4 w-4' />}
                      {chosen && playingIdx !== null ? "Stop" : "Hear it"}
                    </Button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </Step>

      {/* 3 · Words */}
      <Step n={3} title='Write a line' done={step3 && draft.lyrics.trim() !== ""} active={step3}>
        {step3 && (
          <div className='grid gap-4 md:grid-cols-2'>
            <div className='flex flex-col gap-2'>
              <input
                data-track='song-path.song-title'
                value={draft.title}
                onChange={(e) => update({ title: e.target.value })}
                placeholder={progression?.name ?? "Title"}
                aria-label='Song title'
                className='h-11 rounded-md border border-line-subtle bg-surface-raised px-3 text-16 font-semibold text-ink-primary placeholder:text-ink-muted'
              />
              <textarea
                data-track='song-path.lyrics'
                value={draft.lyrics}
                onChange={(e) => update({ lyrics: e.target.value })}
                placeholder={"One line per pass of the chords.\nStart with whatever's true today."}
                aria-label='Lyrics'
                rows={5}
                className='rounded-md border border-line-subtle bg-surface-raised px-3 py-2 text-16 leading-relaxed text-ink-primary placeholder:text-ink-muted'
                data-testid='path-lyrics'
              />
              <p className='text-12 text-ink-muted'>Each line gets the whole progression, spread across its words. Move any chord in the preview.</p>
            </div>
            <div className='min-w-0 rounded-md bg-surface-sunken p-3' aria-label='Preview'>
              <PathPreview
                lyrics={draft.lyrics}
                chords={symbols}
                placements={draft.placements}
                onChange={(placements) => update({ placements })}
              />
            </div>
          </div>
        )}
      </Step>

      {/* 4 · Take */}
      <Step n={4} title='Sing it into the mic' done={!!rec.sketch} active={step3}>
        {step3 && (
          <div className='flex flex-col gap-3'>
            <div className='flex flex-wrap items-center gap-3'>
              {rec.state === "recording" ? (
                <Button data-track='song-path.stop' variant='danger' size='lg' onClick={rec.stop} data-testid='path-stop'>
                  <Square className='h-4 w-4' />
                  Stop · <span className='font-mono tabular-nums'>{formatDuration(rec.elapsed)}</span>
                </Button>
              ) : (
                <Button data-track='song-path.start' variant={rec.sketch ? "secondary" : "primary"} size='lg' onClick={() => void rec.start()} data-testid='path-record'>
                  <Mic className='h-4 w-4' />
                  {rec.sketch ? "Record again" : "Record a take"}
                </Button>
              )}
              {rec.sketch && rec.state !== "recording" && (
                <>
                  <audio controls src={rec.sketch.url} className='h-11 min-w-0 flex-1' data-testid='path-take' />
                  <Button data-track='song-path.discard-take' variant='ghost' size='icon-lg' onClick={rec.discard} aria-label='Discard take'>
                    <Trash2 className='h-4 w-4' />
                  </Button>
                </>
              )}
            </div>
            {rec.error && <p className='text-13 text-danger'>{rec.error}</p>}
            <p className='text-12 text-ink-muted'>
              Uses this device&apos;s microphone. For a proper take with an audio interface, open the{" "}
              <Link data-track='song-path.recorder' href='/music/recorder' className='text-primary-text underline'>
                Recorder
              </Link>{" "}
              after saving.
            </p>
          </div>
        )}
      </Step>

      {/* Save */}
      {step3 && (
        <li className='flex flex-wrap items-center gap-3 rounded-lg border border-line-subtle bg-surface-raised p-4'>
          {user ? (
            <Button data-track='song-path.save' variant='primary' size='lg' onClick={() => void save()} disabled={saving} data-testid='path-save'>
              <Save className='h-4 w-4' />
              {saving ? "Saving…" : `Save “${title}” to Songwriter`}
            </Button>
          ) : (
            <>
              <Button asChild variant='primary' size='lg'>
                <Link data-track='song-path.create-an-account-to-save' href='/register?returnTo=/'>Create an account to save it</Link>
              </Button>
              <span className='text-13 text-ink-muted'>
                Your draft stays here.{" "}
                <Link data-track='song-path.sign-in' href='/login?returnTo=/' className='text-primary-text underline'>
                  Sign in
                </Link>
              </span>
            </>
          )}
          <Button data-track='song-path.start-over' variant='ghost' size='lg' onClick={reset} className='ml-auto'>
            <RotateCcw className='h-4 w-4' />
            Start over
          </Button>
          {saveError && <p className='w-full text-13 text-danger'>{saveError}</p>}
        </li>
      )}
    </ol>
  );
}

function Step({
  n,
  title,
  done,
  active,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  active: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li
      className={cn(
        "rounded-lg border p-4 transition-opacity sm:p-5",
        active ? "border-line-subtle bg-surface-raised" : "border-dashed border-line-subtle opacity-60"
      )}
      aria-current={active && !done ? "step" : undefined}
    >
      <div className={cn("flex items-center gap-3", active && children ? "mb-3" : "")}>
        <span
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-13 font-bold",
            done ? "bg-primary-solid text-ink-on-primary" : active ? "border-2 border-primary-solid text-primary-text" : "border border-line-strong text-ink-muted"
          )}
          aria-hidden
        >
          {done ? <Check className='h-4 w-4' /> : n}
        </span>
        <h3 className='font-display text-17 font-semibold'>{title}</h3>
      </div>
      {children}
    </li>
  );
}
