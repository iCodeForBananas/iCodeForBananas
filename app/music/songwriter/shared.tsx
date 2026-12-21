"use client";

import { useEffect, type ReactNode } from "react";
import { WifiOff } from "lucide-react";
import { Badge } from "@radix-ui/themes";
import ChordHoverPopover from "../../components/ChordHoverPopover";
import { DEFAULT_BPM, formatTime, parseTimeMarker, stripTimeMarker } from "./timing";

// ─── Types ────────────────────────────────────────────────────────────────────

export type SectionType =
  | "intro"
  | "verse"
  | "pre-chorus"
  | "chorus"
  | "bridge"
  | "outro"
  | "other";

export interface Section {
  id: string;
  type: SectionType;
  label: string;
  content: string;
  notes: string;
  chords?: string;
  lyrics?: string;
}

/**
 * Free-form per-song settings kept on the sheet's `metadata` jsonb column —
 * playback preferences that belong to the song rather than the device.
 * Anything reading it must tolerate missing or unexpected values (rows created
 * before a key existed, sheets cached offline).
 */
export interface LeadSheetMetadata {
  /** Pinned to the top of the song list. */
  favorite?: boolean;
  /** Marked done on the home page's pipeline: written, recorded, out. */
  finished?: boolean;
  /** Comma-separated status labels, set in the library; see ./labels. */
  labels?: string;
  /** Drum machine state; see normalizeDrumSettings in DrumMachine.tsx. */
  drums?: {
    pattern?: string;
    steps?: unknown;
    kick?: string;
    /**
     * The snare's voice ("regular" or "brush") from when it had a choice of
     * one. Not read any more: there is one snare.
     */
    snare?: string;
    volume?: number;
    swing?: number;
    levels?: Record<string, number>;
  };
  /**
   * The held chord that used to sit under the kit, which no longer exists.
   * Rows written while it did still carry it. Nothing reads or writes it, and
   * nothing deletes it either.
   */
  drone?: unknown;
  /**
   * The string pad the drone used to be half of, from before that. Nothing
   * reads or writes it, and nothing deletes it either.
   */
  strings?: unknown;
  /**
   * The bass walk-down, which no longer exists. Nothing reads or writes it,
   * and nothing deletes it either.
   */
  subBass?: unknown;
  /** Which parts of the kit are on, and the preset they came from; see kit.ts. */
  kit?: { preset?: string | null; layers?: string[] };
  /** Progressions pinned to the song while writing it, by catalog name; see pinnedProgressions.ts. */
  progressions?: string[];
  /**
   * Rows predate every key above, and rows written by a newer build may carry
   * keys this one has never heard of. Both are read through the normalizers,
   * so an unknown key is simply carried along rather than dropped on save.
   */
  [key: string]: unknown;
}

export interface LeadSheet {
  id: string;
  title: string;
  key: string;
  tempo: number | null;
  general_notes: string;
  sections: Section[];
  metadata?: LeadSheetMetadata | null;
  created_at: string;
  updated_at: string;

  /**
   * The canonical song text. Null on rows the backfill has not reached, which
   * is why every reader goes through sheetToSong in ./song rather than
   * checking this here.
   */
  chordpro?: string | null;
  artist?: string | null;
  capo?: number | null;
  time_signature?: string | null;

  /** Defaults to private. See ./sharing. */
  visibility?: "private" | "unlisted" | "public";
  forked_from_id?: string | null;
  forked_from_title?: string | null;
  forked_from_author?: string | null;
}

// ─── Constants ────────────────────────────────────────────────────────────────

export const SECTION_TYPES: SectionType[] = [
  "intro",
  "verse",
  "pre-chorus",
  "chorus",
  "bridge",
  "outro",
  "other",
];

export const KEYS = [
  "C","C#","D","D#","E","F","F#","G","G#","A","A#","B",
  "Cm","C#m","Dm","D#m","Em","Fm","F#m","Gm","G#m","Am","A#m","Bm",
];

// ─── Offline indicator ────────────────────────────────────────────────────────

export function OfflineBadge() {
  return (
    <Badge color="amber" variant="soft">
      <WifiOff className="w-3.5 h-3.5" />
      Offline — showing cached version
    </Badge>
  );
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function makeSection(type: SectionType = "verse"): Section {
  return {
    id: crypto.randomUUID(),
    type,
    label: type.charAt(0).toUpperCase() + type.slice(1),
    content: "",
    notes: "",
  };
}

/** The type a section name reads as — "Chorus 2" is a chorus, "Vamp" is other. */
export function inferSectionType(label: string): SectionType {
  const l = label.toLowerCase();
  if (l.includes("intro")) return "intro";
  if (l.includes("pre-chorus") || l.includes("prechorus") || l.includes("pre chorus")) return "pre-chorus";
  if (l.includes("chorus")) return "chorus";
  if (l.includes("verse")) return "verse";
  if (l.includes("bridge")) return "bridge";
  if (l.includes("outro")) return "outro";
  return "other";
}

/**
 * What to call the next section of a type: "Verse" until there is one, then
 * "Verse 2", "Verse 3" — counting whatever numbers the song already uses rather
 * than how many sections carry the name, so a deleted Verse 2 isn't reissued.
 */
export function nextSectionLabel(sections: Section[], type: SectionType): string {
  const base = type.charAt(0).toUpperCase() + type.slice(1);
  const lower = base.toLowerCase();
  let highest = 0;
  let taken = false;
  for (const section of sections) {
    const label = (section.label || section.type).trim().toLowerCase();
    if (label === lower) {
      taken = true;
      highest = Math.max(highest, 1);
      continue;
    }
    const m = label.match(/^(.*?)\s+(\d+)$/);
    if (m && m[1] === lower) {
      taken = true;
      highest = Math.max(highest, parseInt(m[2], 10));
    }
  }
  return taken ? `${base} ${highest + 1}` : base;
}

export function migrateSection(s: Section): Section {
  if (s.content !== undefined && s.content !== "") return s;
  const legacy = s.lyrics ?? "";
  return { ...s, content: legacy, chords: undefined, lyrics: undefined };
}

// ─── Print / document title ───────────────────────────────────────────────────

/** What a printed song should be called — also the Save-as-PDF filename. */
export function printableTitle(title: string | undefined): string {
  return title?.trim() || "Untitled Lead Sheet";
}

/**
 * Browsers name the "Save as PDF" file after the document title, so while a
 * song is on screen the tab carries the song's name rather than the route's
 * generic one. Restores the previous title when leaving the page.
 */
export function useSongDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = printableTitle(title);
    return () => {
      document.title = previous;
    };
  }, [title]);
}

/**
 * Print with the song's name in hand. The title is already set by
 * `useSongDocumentTitle`, but the router can rewrite it when route metadata
 * resolves, so it's pinned once more at the moment the dialog opens.
 */
export function printSong(title: string | undefined) {
  document.title = printableTitle(title);
  window.print();
}

export function getPlainText(sheet: LeadSheet): string {
  const lines: string[] = [];
  lines.push(sheet.title || "Untitled");
  const meta: string[] = [];
  if (sheet.key) meta.push(`Key: ${sheet.key}`);
  if (sheet.tempo) meta.push(`Tempo: ${sheet.tempo} BPM`);
  if (meta.length) lines.push(meta.join("  "));
  if (sheet.general_notes) lines.push(sheet.general_notes);
  for (const section of sheet.sections) {
    lines.push("");
    lines.push((section.label || section.type).toUpperCase());
    lines.push(section.content ?? "");
    if (section.notes) lines.push(`↳ ${section.notes}`);
  }
  return lines.join("\n").trimEnd();
}

// ─── ChordPro parser ──────────────────────────────────────────────────────────

interface Segment {
  chord: string;
  lyric: string;
}

function parseChordProLine(line: string): Segment[] {
  const segments: Segment[] = [];
  const parts = line.split(/(\[[^\]]*\])/g);
  let pendingChord = "";
  for (const part of parts) {
    if (part.startsWith("[") && part.endsWith("]")) {
      pendingChord = part.slice(1, -1);
    } else {
      segments.push({ chord: pendingChord, lyric: part });
      pendingChord = "";
    }
  }
  if (pendingChord) segments.push({ chord: pendingChord, lyric: "" });
  return segments;
}

// ─── ChordLyricLine ───────────────────────────────────────────────────────────

export function ChordLyricLine({
  line,
  large = false,
  showTime = false,
  bpm = DEFAULT_BPM,
  trailing,
}: {
  line: string;
  large?: boolean;
  /** Render the line's `@m:ss` cue as a chip. Off everywhere the timing is noise. */
  showTime?: boolean;
  /** The song's tempo, which is what a beat marker's chip is read against. */
  bpm?: number;
  /** Drawn after the last word, e.g. edit mode's syllable count. */
  trailing?: ReactNode;
}) {
  const marker = parseTimeMarker(line, bpm);
  const body = marker ? stripTimeMarker(line) : line;
  const segments = parseChordProLine(body);
  const hasChords = segments.some((s) => s.chord);

  const timeChip = showTime && marker && (
    <span className="mr-2 select-none rounded-md bg-surface-raised px-2 py-1 align-middle font-mono text-[0.7em] text-ink-muted bg-surface-raised text-ink-muted print:hidden">
      {formatTime(marker.start)}
    </span>
  );

  if (!hasChords) {
    return (
      <p
        className={`leadsheet-lyric leadsheet-doc whitespace-pre-wrap break-words ${large ? "text-[1.5em]" : "text-[1em]"} leading-relaxed text-ink-primary`}
      >
        {timeChip}
        {body || "\u00A0"}
        {trailing}
      </p>
    );
  }

  return (
    <p className={`leadsheet-doc whitespace-pre-wrap break-words ${large ? "text-[1.5em]" : "text-[1em]"} leading-relaxed`}>
      {timeChip}
      {segments.map((seg, i) => (
        <span key={i}>
          {seg.chord && (
            <ChordHoverPopover chord={seg.chord}>
              <span className="leadsheet-chord font-semibold text-primary-text text-primary-text">
                [{seg.chord}]
              </span>
            </ChordHoverPopover>
          )}
          <span className="leadsheet-lyric text-ink-primary">{seg.lyric}</span>
        </span>
      ))}
      {trailing}
    </p>
  );
}
