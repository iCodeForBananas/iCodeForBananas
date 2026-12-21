"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, use } from "react";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { createClient } from "@/utils/backend/client";
import { useAuth } from "@/app/hooks/useAuth";
import { Globe, History, Link2, Lock, Minimize2, Pencil, Plus, Redo2, Replace, Tag, Trash2, Undo2 } from "lucide-react";
import { VISIBILITIES, type Visibility } from "../../sharing";
import ReplaceChordBar from "../../ReplaceChordBar";
import VoiceDump from "../../VoiceDump";
import { addToBrainDumpSections, DUMP_LABEL } from "../../brainDump";
import { replaceChord } from "../../chordReplace";
import { Button } from "@/app/components/ui/button";
import {
  type LeadSheet,
  type Section,
  type SectionType,
  inferSectionType,
  migrateSection,
  ChordLyricLine,
  getPlainText,
  printSong,
  useSongDocumentTitle,
} from "../../shared";
import { cacheSheet, forgetSheet, getCachedSheet, getCachedSheetList, queuePendingEdit } from "../../offlineCache";
import { goTo } from "../../offlineNav";
import { forgetWrite, writeSettled } from "../../pendingWrites";
import { scheduleDelete } from "../../deleteLater";
import { useCommands } from "@/app/components/ui/command-palette";
import { SongTakes } from "../../SongTakes";
import { PrintChords } from "../../PrintChords";
import { sheetToSong } from "../../song";
import InlineLineInput, { openLineAt } from "../../InlineLineInput";
import SyllableCount from "../../SyllableCount";
import { stepLine } from "../../lineStep";
import { LINE_POS_ATTR, readLineDrop, useSheetChordDrag, type LineDrop } from "../../SheetChordDrag";
import { moveChordBetweenLines, placeChordFromText, storedDropOffset } from "../../chordMove";
import SectionEditor from "../../SectionEditor";
import { asSectionHeader } from "../../songText";
import {
  LineDndProvider,
  SortableLine,
  SortableLines,
  lineDragId,
  type LinePos,
} from "../../LineReorder";
import { serializeSheet } from "../../serialize";
import { snapshotRevision } from "../../revisions";
import { transposeText } from "../../../../lib/transpose";
import { buildTimeline, cueAt, lineKey, type Timeline } from "../../timing";
import { PlaybackBar, usePlayback, usePlaybackKeys } from "../../PlaybackBar";
import { findYouTubeLink } from "../../youtube";
import { YouTubePanel, useYouTubePlayback } from "../../YouTubePlayer";
import {
  clampBpm,
  DEFAULT_BPM,
} from "../../Tempo";
import {
  getCueTagInfo,
  hasCueTag,
  parseCueEvents,
  stripCueMarkers,
} from "../../cues";
import { DEFAULT_KIT, kitFromMetadata, kitToMetadata, type KitSettings } from "../../kit";
import styles from "../../songwriter.module.css";
import TopBar from "../../TopBar";
import ShareMenu from "../../ShareMenu";
import FeedbackButton from "../../FeedbackButton";
import { CommentsReview } from "../../LineComments";
import { useSongComments } from "../../useSongComments";
import { useAutoFit } from "../../useAutoFit";
import { readPanelOpen, writePanelOpen } from "../../panelStorage";
import { PINNED_KEY, pinnedFromMetadata } from "../../pinnedNames";
import { track } from "@/app/lib/analytics";
import { allLabels, labelsOf } from "../../labels";
import LabelsDialog from "../../LabelsDialog";
import {
  MIN_SCALE,
  MAX_SCALE,
  MIN_COLUMN_COUNT,
  MAX_COLUMN_COUNT,
  DEFAULT_COLUMN_COUNT,
  MIN_COLUMN_WIDTH_VW,
  MAX_COLUMN_WIDTH_VW,
  DEFAULT_COLUMN_WIDTH_VW,
} from "../../previewLayout";

// Loaded when first opened rather than with the song: the drums panel carries
// the whole kit editor and WAV export, and most visits just read the song.
/** The revisions dialog and its diff, loaded when it is first opened. */
const RevisionHistory = dynamic(() => import("../../RevisionHistory").then((m) => m.RevisionHistory), { ssr: false });
const PreviewSidebar = dynamic(() => import("../../PreviewSidebar"), { ssr: false });
const ProgressionsPanel = dynamic(() => import("../../ProgressionsPanel"), { ssr: false });
// Silent until the drums play, so the engine loads after the page rather than with it.
const KitPlayer = dynamic(() => import("../../KitPlayer").then((m) => m.KitPlayer), { ssr: false });
const PerformanceView = dynamic(() => import("../../PerformanceView").then((m) => m.PerformanceView), {
  ssr: false,
});

/** Nothing sounding. Hoisted so the memo below keeps one identity for it. */
const NO_LAYERS: ReadonlySet<string> = new Set<string>();

// Per-song localStorage keys: leadSheet:${id}:fontScale, leadSheet:${id}:columnCount,
// leadSheet:${id}:columnWidthVw
// The tempo is not local — it lives on the song's tempo column.

function loadFontScale(id: string): number {
  if (typeof window === "undefined") return 100;
  try {
    const saved = localStorage.getItem(`leadSheet:${id}:fontScale`);
    const parsed = saved ? parseInt(saved) : NaN;
    if (!isNaN(parsed)) return Math.min(MAX_SCALE, Math.max(MIN_SCALE, parsed));
  } catch {}
  return 100;
}

function loadColumnCount(id: string): number {
  if (typeof window === "undefined") return DEFAULT_COLUMN_COUNT;
  try {
    const saved = localStorage.getItem(`leadSheet:${id}:columnCount`);
    const parsed = saved ? parseInt(saved) : NaN;
    if (!isNaN(parsed)) return Math.min(MAX_COLUMN_COUNT, Math.max(MIN_COLUMN_COUNT, parsed));
  } catch {}
  return DEFAULT_COLUMN_COUNT;
}

function loadColumnWidthVw(id: string): number {
  if (typeof window === "undefined") return DEFAULT_COLUMN_WIDTH_VW;
  try {
    const saved = localStorage.getItem(`leadSheet:${id}:columnWidthVw`);
    const parsed = saved ? parseInt(saved) : NaN;
    if (!isNaN(parsed)) return Math.min(MAX_COLUMN_WIDTH_VW, Math.max(MIN_COLUMN_WIDTH_VW, parsed));
  } catch {}
  return DEFAULT_COLUMN_WIDTH_VW;
}

/**
 * Edit mode's way out. It floats over the sheet rather than sitting above it,
 * so going into edit mode moves nothing: the song stays where it was read.
 */
function EditModeDone({
  onDone,
  onUndo,
  onRedo,
  canUndo,
  canRedo,
}: {
  onDone: () => void;
  onUndo: () => void;
  onRedo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}) {
  return (
    <div className='fixed bottom-6 right-6 z-[60] flex items-center gap-3 rounded-full bg-surface-overlay py-2 pl-4 pr-2 shadow-lg ring-1 ring-line-subtle print:hidden'>
      <span className='text-sm text-ink-muted'>Tap a line to edit it</span>
      <span className='flex items-center gap-1'>
        <Button data-track='songwriter.preview.undo' variant='ghost' type='button' size='icon-sm' onClick={onUndo} disabled={!canUndo} aria-label='Undo' title='Undo (Ctrl+Z)'>
          <Undo2 className='h-4 w-4' />
        </Button>
        <Button data-track='songwriter.preview.redo' variant='ghost' type='button' size='icon-sm' onClick={onRedo} disabled={!canRedo} aria-label='Redo' title='Redo (Ctrl+Shift+Z)'>
          <Redo2 className='h-4 w-4' />
        </Button>
      </span>
      <Button data-track='songwriter.preview.done' variant="primary" type='button' size='sm' onClick={onDone} className='shrink-0 rounded-full'>
        Done
      </Button>
    </div>
  );
}

/** What an edit can change, and so what undo puts back. */
type SongSnapshot = Pick<LeadSheet, "title" | "capo" | "sections">;
/** Edits kept for undo; the oldest drop off past this. */
const MAX_UNDO = 200;

const samePos = (a: LinePos | null, sectionIndex: number, lineIndex: number) =>
  !!a && a.sectionIndex === sectionIndex && a.lineIndex === lineIndex;

/** Edit mode's handle on the lines: each one an input, edited where it sits. */
interface LineEditing {
  /** A new line that isn't in the song yet — the end of a section, or under one just entered. */
  draft: LinePos | null;
  /** A line whose input should take the caret as soon as it appears. */
  focus: LinePos | null;
  onFocused: () => void;
  /** The line open for typing: tapped, it shows its input over itself. */
  active: LinePos | null;
  onOpen: (pos: LinePos) => void;
  onClose: () => void;
  /** `insert` means `pos` is the draft, so the text goes in rather than over. */
  onCommit: (pos: LinePos, text: string, insert: boolean, andAnother: boolean) => void;
  onDelete: (pos: LinePos, expected: string) => void;
  onDraft: (pos: LinePos) => void;
  /** Up or Down from the open line: saves it and opens the next one. True when it moved. */
  onStep: (pos: LinePos, dir: 1 | -1, text: string, caretX: number | null) => boolean;
  /**
   * A chord dragged to `drop`: the `index`th chord shown on a line, or one
   * dragged out of the line open for typing, which is saved as `text` (what
   * was typed there, less the chord).
   */
  onMoveChord: (from: LinePos, chord: { index: number } | { text: string; token: string }, drop: LineDrop) => void;
  onDiscardDraft: () => void;
}

/** Edit mode's handle on the song's bar: its title and capo, changed where they're read. */
interface SongEditing {
  onTitle: (title: string) => void;
  onCapo: (capo: number | null) => void;
}

/** The highest capo the select offers, as in the Freeform editor's field. */
const MAX_CAPO = 12;

/**
 * The title as an input in the heading's own place and size. It saves when it
 * loses focus or on Enter; Escape puts back what was there.
 */
function SongTitleInput({ title, fullscreen, onCommit }: { title: string; fullscreen: boolean; onCommit: (title: string) => void }) {
  // Keyed on the title by its parent, so a save from elsewhere (or one
  // flipped back after a failure) starts it afresh.
  const [value, setValue] = useState(title);
  const commit = () => {
    const next = value.trim();
    if (next !== title) onCommit(next);
    else setValue(title);
  };
  return (
    <input
      data-track='songwriter.preview.song-title'
      type='text'
      aria-label='Song title'
      value={value}
      placeholder='Untitled'
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        else if (e.key === "Escape") {
          setValue(title);
          // Blur after the reset lands, so the blur commits nothing.
          const input = e.currentTarget;
          requestAnimationFrame(() => input.blur());
        }
      }}
      className={`min-w-0 flex-1 basis-[12rem] rounded-md border border-line-subtle bg-transparent px-2 -mx-2 font-bold leading-tight text-ink-primary outline-none focus:border-[var(--ds-color-primary-solid)] ${
        fullscreen ? "text-[1.75em]" : "text-[1.5em]"
      }`}
    />
  );
}

const SheetContent = memo(function SheetContent({
  sheet,
  fullscreen,
  columnCount,
  columnWidthVw,
  transposeSteps = 0,
  timeline,
  activeCueIndex = null,
  onSeekToLine,
  editing,
  onMoveLine,
  onAddSection,
  onEditSection,
  onDeleteSection,
  songEditing,
  bpm,
  kit,
  afterBar,
  onEditLabels,
  onToggleVisibility,
  flowLines = false,
}: {
  sheet: LeadSheet;
  fullscreen: boolean;
  /** Present on screen for the owner: the visibility chip flips the song between private and public. */
  onToggleVisibility?: () => void;
  /** Present on screen for the owner: makes the label chips the way to edit them. */
  onEditLabels?: () => void;
  /** Sits between the song's bar and its sections: the printed sheet's chord diagrams. */
  afterBar?: React.ReactNode;
  columnCount?: number;
  columnWidthVw?: number;
  transposeSteps?: number;
  /** For the reference's third chip — the kit's preset name, or "Custom kit". */
  kit?: KitSettings;
  /** Present only while playback is open — otherwise the sheet renders untouched. */
  timeline?: Timeline;
  activeCueIndex?: number | null;
  onSeekToLine?: (sectionIndex: number, lineIndex: number) => void;
  /** Present only in edit mode — it turns every line into an input, edited in place. */
  editing?: LineEditing;
  /** Present in edit mode — gives every line a grip and accepts the drop. */
  onMoveLine?: (from: LinePos, to: LinePos) => void;
  /** Opens the new-section sheet, landing the section after the one given. */
  onAddSection?: (afterIndex: number) => void;
  /** Present in edit mode — makes a section's badge the way to rename it. */
  onEditSection?: (sectionIndex: number) => void;
  /** Present in edit mode — puts a delete button on each section's heading row. */
  onDeleteSection?: (sectionIndex: number) => void;
  /** Present in edit mode — turns the title and the capo chip into fields. */
  songEditing?: SongEditing;
  /** Tempo the song's beat markers are read at — the live one, not the saved one. */
  bpm?: number;
  /**
   * Lets a section run on into the next column, breaking only between lines,
   * so one long section (a big Brain Dump) fills the columns instead of
   * standing as one tall block. A heading stays with its first line.
   */
  flowLines?: boolean;
}) {
  const beatTempo = bpm ?? sheet.tempo ?? DEFAULT_BPM;
  const columnsActive = !!(columnCount || columnWidthVw);
  const chordDrag = useSheetChordDrag();
  return (
    <div>
      {chordDrag.overlay}
      {/* The song's bar: the full width of the sheet, whatever the columns
          below are doing. Title, then the capo with the song's notes beside
          it, then tempo and pattern. Key doesn't get a chip of its own: the
          reference has no slot for it here, and it's still readable (and
          editable) as `Key: G` in Freeform. */}
      <div
        data-testid='sheet-bar'
        className={`w-full flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line-subtle ${fullscreen ? "mb-8 pb-6" : "mb-6 pb-3"}`}
      >
        {songEditing ? (
          <>
            <SongTitleInput key={sheet.title ?? ""} title={sheet.title ?? ""} fullscreen={fullscreen} onCommit={songEditing.onTitle} />
            <select
              data-track='songwriter.preview.capo'
              aria-label='Capo'
              value={sheet.capo ?? 0}
              onChange={(e) => songEditing.onCapo(Number(e.target.value) || null)}
              className={`${styles.chip} ${sheet.capo ? styles.chipAccent : ""} cursor-pointer text-[0.875em]`}
            >
              {Array.from({ length: MAX_CAPO + 1 }, (_, n) => (
                <option key={n} value={n}>
                  {n ? `Capo ${n}` : "No capo"}
                </option>
              ))}
            </select>
          </>
        ) : (
          <>
            <h1
              className={`font-bold leading-tight text-ink-primary ${fullscreen ? "text-[1.75em]" : "text-[1.5em]"}`}
            >
              {sheet.title || "Untitled"}
            </h1>
            <span className={`${styles.chip} ${sheet.capo ? styles.chipAccent : ""} text-[0.875em]`}>
              {sheet.capo ? `Capo ${sheet.capo}` : "No capo"}
            </span>
          </>
        )}
        {sheet.general_notes ? (
          <p className='flex-1 min-w-[12rem] italic text-ink-muted text-[0.875em]'>{sheet.general_notes}</p>
        ) : (
          <div className='flex-1' />
        )}
        <div className='flex flex-wrap gap-2 text-[0.875em]'>
          {sheet.tempo && <span className={styles.chip}>{sheet.tempo} bpm</span>}
          <span className={styles.chip}>{kit?.preset ?? "Custom kit"}</span>
          {onToggleVisibility && <VisibilityChip visibility={sheet.visibility ?? "private"} onToggle={onToggleVisibility} />}
          {labelsOf(sheet.metadata).map((label) =>
            onEditLabels ? (
              <button
                data-track='songwriter.preview.edit-labels'
                key={label.toLowerCase()}
                type='button'
                onClick={onEditLabels}
                title='Edit labels'
                className={`${styles.chip} cursor-pointer`}
                data-testid='song-label'
              >
                {label}
              </button>
            ) : (
              <span key={label.toLowerCase()} className={styles.chip} data-testid='song-label'>
                {label}
              </span>
            )
          )}
          {onEditLabels && (
            <button
              data-track='songwriter.preview.edit-labels-2'
              type='button'
              onClick={onEditLabels}
              aria-label='Edit labels'
              title='Edit labels'
              className={`${styles.chip} cursor-pointer border-dashed`}
              data-testid='edit-labels'
            >
              <Tag className='h-[1em] w-[1em]' />
              {labelsOf(sheet.metadata).length === 0 && <span className='ml-1'>Labels</span>}
            </button>
          )}
        </div>
      </div>
      {afterBar}

      <div
        className={`space-y-8 ${columnsActive ? "leadsheet-columns" : ""}`}
        style={
          columnsActive
            ? ({
                "--leadsheet-col-count": columnCount,
                "--leadsheet-col-width": columnWidthVw ? `${columnWidthVw}vw` : undefined,
                width:
                  columnWidthVw && columnCount
                    ? `calc(${columnCount} * ${columnWidthVw}vw + ${(columnCount - 1) * 2}rem)`
                    : undefined,
                maxWidth: "100%",
                marginLeft: "auto",
                marginRight: "auto",
              } as React.CSSProperties)
            : undefined
        }
      >
        {sheet.sections.map((section: Section, sectionIndex: number) => {
          const lines = (section.content ?? "").split("\n");
          return (
            <div key={section.id} style={{ breakInside: flowLines ? "auto" : "avoid" }}>
              <div className='relative mb-4' style={flowLines ? { breakAfter: "avoid" } : undefined}>
                {/* Same span in and out of edit mode, so the heading keeps its
                    height; in edit mode a tap on it renames the section. */}
                <span
                  data-track='songwriter.preview.edit-section'
                  role={onEditSection ? "button" : undefined}
                  tabIndex={onEditSection ? 0 : undefined}
                  onClick={onEditSection ? () => onEditSection(sectionIndex) : undefined}
                  onKeyDown={
                    onEditSection
                      ? (e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            onEditSection(sectionIndex);
                          }
                        }
                      : undefined
                  }
                  title={onEditSection ? "Rename this section" : undefined}
                  className={`text-[0.75em] font-bold uppercase tracking-widest px-2 py-1 rounded-md ${
                    onEditSection ? "cursor-pointer hover:opacity-80" : ""
                  }`}
                  style={{ background: "var(--ds-color-primary-solid)", color: "var(--ds-color-text-on-primary)" }}
                >
                  {section.label || section.type}
                  {onEditSection && <Pencil className='ml-2 inline h-3 w-3 align-[-0.1em]' />}
                </span>
                {/* Laid over the heading's row, so they take no room of their own. */}
                {(editing || onAddSection) && (
                  <div className='absolute right-0 top-1/2 flex -translate-y-1/2 gap-1 print:hidden'>
                    {editing && (
                      <Button
                        data-track='songwriter.preview.add-a-line-at'
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() => editing.onDraft({ sectionIndex, lineIndex: lines.length })}
                        title='Add a line at the end of this section'
                      >
                        <Plus className='w-3.5 h-3.5' />
                        Line
                      </Button>
                    )}
                    {onAddSection && (
                      <Button
                        data-track='songwriter.preview.start-a-new-verse-chorus'
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() => onAddSection(sectionIndex)}
                        title='Start a new verse, chorus or bridge after this one'
                      >
                        <Plus className='w-3.5 h-3.5' />
                        Section
                      </Button>
                    )}
                    {onDeleteSection && (
                      <Button
                        data-track='songwriter.preview.delete-section'
                        type='button'
                        variant='ghost'
                        size='sm'
                        onClick={() => onDeleteSection(sectionIndex)}
                        aria-label={`Delete ${section.label || section.type}`}
                        title='Delete this section and its lines'
                      >
                        <Trash2 className='w-3.5 h-3.5' />
                      </Button>
                    )}
                  </div>
                )}
              </div>
              {/* No overflow-x here: long lines wrap rather than scroll sideways,
                  so nothing renders a horizontal scrollbar on screen or in print. */}
              <div className='space-y-3'>
                <SortableLines enabled={!!onMoveLine} sectionIndex={sectionIndex} count={lines.length}>
                {lines.map((line, i) => {
                  const sectionName = section.label || section.type;
                  // A new line goes in above whatever is at its index, and
                  // isn't one of the sortable rows until it's saved.
                  const draftRow = (lineIndex: number) =>
                    editing && samePos(editing.draft, sectionIndex, lineIndex) ? (
                      <div key={`draft:${lineIndex}`} className='rounded-md px-2'>
                        <InlineLineInput
                          value=''
                          label={`${sectionName}, new line`}
                          autoFocus
                          large={fullscreen}
                          trailing={(text) => <SyllableCount line={text} />}
                          onCommit={(text, another) =>
                            editing.onCommit({ sectionIndex, lineIndex }, text, true, another)
                          }
                          onDelete={editing.onDiscardDraft}
                        />
                      </div>
                    ) : null;
                  const blank = line.trim() === "";
                  const cueInfo = blank ? null : getCueTagInfo(line);
                  // A bracket can be a cue and still cue nothing — a `[drone]` from
                  // before that layer was retired — so whether to strip is asked
                  // separately from whether there is a badge to show.
                  const displayLine = !blank && hasCueTag(line) ? stripCueMarkers(line) : line;
                  const cueIndex = timeline?.lineCue.get(lineKey(sectionIndex, i));
                  const active = cueIndex !== undefined && cueIndex === activeCueIndex;
                  const seekable = cueIndex !== undefined && !!onSeekToLine;
                  const rowClass = blank
                    ? `h-3 ${flowLines ? "break-inside-avoid" : ""}`
                    : `rounded-md px-2 ${flowLines ? "break-inside-avoid" : ""} transition-colors duration-150 ${
                        active ? "bg-primary-solid/20 shadow-[inset_3px_0_0_0_var(--ds-color-primary-solid)]" : ""
                      } ${seekable ? "cursor-pointer print:cursor-auto" : ""}`;
                  const body = blank ? null : (
                    <>
                      {cueInfo && (
                        <span
                          className={`inline-flex items-center gap-1 text-[0.65em] font-bold tracking-wide uppercase px-2 py-1 rounded-md mr-2 print:hidden ${
                            !cueInfo.isStop ? "bg-success/15 text-success" : "bg-danger/15 text-danger"
                          }`}
                        >
                          🥁 {cueInfo.label}
                        </span>
                      )}
                      <ChordLyricLine
                        line={transposeSteps !== 0 ? transposeText(displayLine, transposeSteps) : displayLine}
                        large={fullscreen}
                        showTime={!!timeline}
                        bpm={beatTempo}
                        trailing={editing ? <SyllableCount line={displayLine} /> : undefined}
                      />
                    </>
                  );
                  if (editing) {
                    // Edit mode draws the line exactly as it reads, so nothing
                    // moves on the way in. A tap opens an input laid over that
                    // one line, with its grip and bin; the rest stay put.
                    const pos = { sectionIndex, lineIndex: i };
                    const open = samePos(editing.active, sectionIndex, i) || samePos(editing.focus, sectionIndex, i);
                    const dragId = lineDragId(sectionIndex, i);
                    const row = (grip: React.ReactNode) => (
                      <>
                        <div
                          data-track='songwriter.preview.edit'
                          role='button'
                          tabIndex={0}
                          aria-label={`Edit ${sectionName}, line ${i + 1}`}
                          {...{ [LINE_POS_ATTR]: `${sectionIndex}:${i}` }}
                          onPointerDown={(e) => {
                            // A press on a chord picks it up, to go anywhere in the song.
                            if (open || e.pointerType === "touch") return;
                            chordDrag.begin(e, pos, {
                              drop: (from, index, drop) => editing.onMoveChord(from, { index }, drop),
                            });
                          }}
                          onClick={(e) => {
                            if (open || chordDrag.justDropped()) return;
                            openLineAt(e.clientX, e.clientY);
                            editing.onOpen(pos);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              editing.onOpen(pos);
                            }
                          }}
                          className={`cursor-text outline-none focus-visible:ring-2 focus-visible:ring-focus/40 rounded-md ${blank ? "h-full" : ""} ${open ? "invisible" : ""}`}
                        >
                          {body}
                        </div>
                        {open && (
                          <InlineLineInput
                            // Keyed by the text, so a save that changes the line
                            // starts the input over from what the song now says.
                            key={`${i}:${line}`}
                            value={line}
                            label={`${sectionName}, line ${i + 1}`}
                            autoFocus
                            large={fullscreen}
                            onFocused={editing.onFocused}
                            onClose={editing.onClose}
                            onCommit={(text, another) => editing.onCommit(pos, text, false, another)}
                            onStep={(dir, text, x) => editing.onStep(pos, dir, text, x)}
                            onDelete={(expected) => editing.onDelete(pos, expected)}
                            leading={onMoveLine ? grip : null}
                            trailing={(text) => <SyllableCount line={text} />}
                            chordOut={{
                              marker: (x, y) => readLineDrop(x, y)?.marker ?? null,
                              drop: (text, token, x, y) => {
                                const drop = readLineDrop(x, y);
                                if (!drop) return false;
                                editing.onMoveChord(pos, { text, token }, drop);
                                return true;
                              },
                            }}
                            // Exactly over the line's own text, so opening it moves nothing.
                            // A blank line has no text to cover, so it gets a backing.
                            className={`absolute inset-x-2 top-0 z-20 ${blank ? "rounded-sm bg-surface-base" : ""}`}
                          />
                        )}
                      </>
                    );
                    return [
                      draftRow(i),
                      onMoveLine ? (
                        <SortableLine key={dragId} id={dragId} className={`relative ${rowClass}`}>
                          {row}
                        </SortableLine>
                      ) : (
                        <div key={dragId} className={`relative ${rowClass}`}>
                          {row(null)}
                        </div>
                      ),
                      i === lines.length - 1 ? draftRow(lines.length) : null,
                    ];
                  }
                  if (blank) return <div key={i} data-fit-line className={rowClass} />;
                  return (
                    <div
                      data-track='songwriter.preview.seek-to-line'
                      key={i}
                      data-fit-line
                      data-active-cue={active || undefined}
                      role={seekable ? "button" : undefined}
                      onClick={seekable ? () => onSeekToLine!(sectionIndex, i) : undefined}
                      className={rowClass}
                    >
                      {body}
                    </div>
                  );
                })}
                </SortableLines>
              </div>
              {section.notes && (
                <p className={`mt-3 italic text-ink-muted text-ink-muted ${fullscreen ? "text-[1em]" : "text-[0.875em]"}`}>
                  ↳ {section.notes}
                </p>
              )}
            </div>
          );
        })}
        {onAddSection && sheet.sections.length === 0 && (
          <Button data-track='songwriter.preview.add-section' type='button' size='lg' variant='secondary' onClick={() => onAddSection(-1)} className='w-full'>
            <Plus className='w-3.5 h-3.5' />
            Add section
          </Button>
        )}
      </div>
    </div>
  );
});

const VISIBILITY_ICONS = { private: Lock, unlisted: Link2, public: Globe } as const;

/** Who can see the song, as a chip in its bar; a tap flips it between private and public. */
function VisibilityChip({ visibility, onToggle }: { visibility: Visibility; onToggle: () => void }) {
  const Icon = VISIBILITY_ICONS[visibility];
  const label = VISIBILITIES.find((v) => v.value === visibility)?.label ?? visibility;
  const next = visibility === "public" ? "private" : "public";
  return (
    <button
      data-track='songwriter.preview.toggle-visibility'
      type='button'
      onClick={onToggle}
      title={`${label}. Tap to make it ${next}.`}
      aria-label={`Visibility: ${label}. Make it ${next}`}
      className={`${styles.chip} cursor-pointer gap-1`}
      data-testid='song-visibility'
    >
      <Icon className='h-[1em] w-[1em]' />
      <span>{label}</span>
    </button>
  );
}

export default function PreviewLeadSheet({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [sheet, setSheet] = useState<LeadSheet | null>(null);
  const [loading, setLoading] = useState(true);
  const [offline, setOffline] = useState(false);
  // What readers of the share link said about the song, to go through and resolve.
  const comments = useSongComments(id, user);
  const [fullscreen, setFullscreen] = useState(false);
  // Escape leaves fullscreen, unless something else (a field being edited,
  // an open dialog or menu) has its own use for the key.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable], [role='dialog'], [role='menu']")) return;
      setFullscreen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [fullscreen]);
  const [fontScale, setFontScale] = useState(() => loadFontScale(id));
  const [columnCount, setColumnCount] = useState(() => loadColumnCount(id));
  const [columnWidthVw, setColumnWidthVw] = useState(() => loadColumnWidthVw(id));
  const [transposeSteps, setTransposeSteps] = useState(0);
  // Edit mode is a layer over the preview, not a different page: the song keeps
  // its size, columns and key, and every line becomes something you can tap.
  const [performing, setPerforming] = useState(false);

  const songCommands = useMemo(
    () => [
      {
        id: "transpose:up",
        label: "Transpose up a semitone",
        group: "This song",
        keywords: "key pitch higher raise",
        run: () => setTransposeSteps((steps) => steps + 1),
      },
      {
        id: "transpose:down",
        label: "Transpose down a semitone",
        group: "This song",
        keywords: "key pitch lower drop",
        run: () => setTransposeSteps((steps) => steps - 1),
      },
      {
        id: "transpose:reset",
        label: "Back to the written key",
        group: "This song",
        keywords: "transpose reset original concert",
        run: () => setTransposeSteps(0),
      },
      {
        id: "performance",
        label: "Toggle performance mode",
        group: "This song",
        keywords: "fullscreen stage live big large play autoscroll",
        run: () => setPerforming((on) => !on),
      },
    ],
    []
  );
  useCommands("song", songCommands);

  const [editMode, setEditMode] = useState(false);
  /** A new line being typed in edit mode, not in the song until it's saved. */
  const [lineDraft, setLineDraft] = useState<LinePos | null>(null);
  /** A line whose input should take the caret when it appears (a new section's first). */
  const [lineFocus, setLineFocus] = useState<LinePos | null>(null);
  /** The line whose input is open over it. */
  const [lineActive, setLineActive] = useState<LinePos | null>(null);
  const leaveEditMode = () => {
    setEditMode(false);
    setLineDraft(null);
    setLineFocus(null);
    setLineActive(null);
  };
  /** Index the new section lands after; -1 puts it at the top of a bare song. */
  const [sectionAfter, setSectionAfter] = useState<number | null>(null);
  /** Index of the section whose name is open for editing. */
  const [sectionEdit, setSectionEdit] = useState<number | null>(null);
  // An edit that couldn't be saved is put back and said so in a toast.
  const [editError, setEditError] = useState<string | null>(null);
  const editErrorTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showEditError = (message: string) => {
    setEditError(message);
    if (editErrorTimer.current) clearTimeout(editErrorTimer.current);
    editErrorTimer.current = setTimeout(() => setEditError(null), 5000);
  };
  const [playbackOpen, setPlaybackOpen] = useState(false);
  // The drums panel defaults open on a wide screen and closed on a narrow
  // one, but only for a first-time visitor with nothing stored yet. Starts false
  // (SSR-safe; matches whatever the server rendered) and is corrected in the
  // mount effect below, which also restores a stored preference.
  const [drumsOpen, setDrumsOpen] = useState(false);
  // The Progressions panel shares the drums panel's slot on the right, so only
  // one of the two is open at a time.
  const [progressionsOpen, setProgressionsOpen] = useState(false);
  // Auto-fit on by default, matching the reference — the text size stepper
  // only takes over once A-/A+ is pressed.
  const [autoFit, setAutoFit] = useState(true);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const [follow, setFollow] = useState(true);
  const [autoPlay, setAutoPlay] = useState(false);
  const [bpm, setBpm] = useState(DEFAULT_BPM);
  // Open-ended layer state: any cue tag layer name lives here, and the cue
  // events during a timed playback are what write it. Every name the kit knows
  // is wired — drum, claps, shimmer. A cue naming something else is still
  // tracked here and simply makes no sound, which is what a song still
  // carrying a [sub] from before that layer was removed now does. A [drone]
  // never gets this far: the cue parser drops it.
  const [activeLayers, setActiveLayers] = useState<Set<string>>(new Set());
  const [kit, setKit] = useState<KitSettings>(DEFAULT_KIT);
  /**
   * The kit's own transport, which is not the same as the song's.
   *
   * Pressing play on the kit sounds whatever the kit has switched on and loops
   * it. Timed playback is the other way round: the song's cues decide what is
   * sounding bar by bar, and this stands aside for them.
   */
  const [kitPlaying, setKitPlaying] = useState(false);
  // A song with a YouTube link always plays along with it (it was a toggle in
  // the sidebar's Playback section, which is gone).
  const withVideo = true;
  const [localVolume, _setLocalVolume] = useState<number | null>(null);
  const localVolumeRef = useRef<number | null>(null);
  const setLocalVolume = (v: number | null) => { localVolumeRef.current = v; _setLocalVolume(v); };
  const bpmSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const kitSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fadeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastCueEventIdxRef = useRef<number>(-2); // -2 = uninitialized

  // Printing to PDF should offer the song's name, not "Preview Lead Sheet".
  useSongDocumentTitle(sheet?.title);

  // A phone has no room for the sheet and a side panel together, so both
  // start folded away there and open over the song only when asked for; a
  // wide screen gets both open by default, same as the reference — but only
  // when Michael hasn't opened or closed one before, in which case that
  // preference wins regardless of width. This runs once, well before the
  // panels themselves first render (they're gated behind the sheet's own
  // async load), so there's no flash of the wrong state to suppress.
  useEffect(() => {
    // Open beside the sheet only where it gets its own column (see .sidePanel);
    // on a tablet in portrait it would cover the song, so it starts closed.
    const wide = window.matchMedia("(min-width: 1101px)").matches;
    const progressions = readPanelOpen("progressions") ?? false;
    setProgressionsOpen(progressions);
    setDrumsOpen(!progressions && (readPanelOpen("drums") ?? wide));
  }, []);

  const toggleDrums = () => {
    const next = !drumsOpen;
    setDrumsOpen(next);
    writePanelOpen("drums", next);
    if (next && progressionsOpen) {
      setProgressionsOpen(false);
      writePanelOpen("progressions", false);
    }
  };
  const toggleProgressions = () => {
    const next = !progressionsOpen;
    setProgressionsOpen(next);
    writePanelOpen("progressions", next);
    if (next && drumsOpen) {
      setDrumsOpen(false);
      writePanelOpen("drums", false);
    }
  };
  const closeProgressions = () => {
    setProgressionsOpen(false);
    writePanelOpen("progressions", false);
  };
  // The backdrop click that dismisses an overlay drawer on a narrow screen —
  // a deliberate close same as the toggle button, so it persists too.
  const closeDrums = () => {
    setDrumsOpen(false);
    writePanelOpen("drums", false);
  };

  // The reference's fit(): binary-search the largest size/column-count that
  // lays the sheet out without overflow. Play mode only — editing lines or
  // fullscreen each need the size pinned, not recalculated out from under
  // a tap in progress.
  useAutoFit({
    enabled: autoFit && !editMode && !fullscreen,
    containerRef: stageRef,
    contentRef: sheetRef,
    minScale: MIN_SCALE,
    maxScale: MAX_SCALE,
    minCols: MIN_COLUMN_COUNT,
    maxCols: MAX_COLUMN_COUNT,
    scale: fontScale,
    cols: columnCount,
    onFit: ({ scale, cols }) => {
      updateFontScale(scale);
      updateColumnCount(cols);
    },
    deps: [sheet?.id, sheet?.sections, transposeSteps, drumsOpen, progressionsOpen],
  });

  // ─── Timed playback ─────────────────────────────────────────────────────────

  const timeline = useMemo(() => buildTimeline(sheet?.sections ?? [], bpm), [sheet, bpm]);
  const hasTiming = timeline.cues.length > 0;

  // A YouTube link in the song promotes the recording to the transport's clock.
  // The stopwatch stays wired up underneath as the fallback for a video that
  // won't embed.
  const videoLink = useMemo(() => findYouTubeLink(sheet), [sheet]);
  const stopwatch = usePlayback(timeline.duration);
  // YouTube itself is never available offline, however the sheet got here.
  const video = useYouTubePlayback(playbackOpen && withVideo && !offline ? videoLink : null, timeline.duration);
  const videoDrivesPlayback = !!videoLink && withVideo && !offline && video.status !== "error";
  const playback = videoDrivesPlayback ? video.playback : stopwatch;
  const { seek, toggle, stop, time } = playback;
  const activeCue = playbackOpen ? cueAt(timeline, time) : null;
  const activeCueIndex = activeCue?.index ?? null;
  usePlaybackKeys(playback, playbackOpen);

  // ── Cue timeline automation ────────────────────────────────────────────────
  const cueEvents = useMemo(
    () => (sheet ? parseCueEvents(sheet.sections, bpm) : []),
    [sheet, bpm]
  );

  // Which layers are sounding right now. The song's cues own this while a timed
  // playback is running; the rest of the time it is the kit's own set, gated on
  // the kit's transport.
  const cueDriven = playbackOpen && cueEvents.length > 0;
  const soundingLayers = useMemo(
    () => (cueDriven ? activeLayers : kitPlaying ? new Set<string>(kit.layers) : NO_LAYERS),
    [cueDriven, activeLayers, kitPlaying, kit.layers],
  );

  // When playback closes, reset the tracker (leave drum state for manual control).
  useEffect(() => {
    if (!playbackOpen) {
      lastCueEventIdxRef.current = -2;
      if (fadeTimerRef.current) { clearInterval(fadeTimerRef.current); fadeTimerRef.current = null; }
      setLocalVolume(null);
      setActiveLayers(new Set());
    }
  }, [playbackOpen]);

  // Watch the playback clock and fire cue events at their marked times.
  useEffect(() => {
    if (!playbackOpen || cueEvents.length === 0) return;

    let idx = -1;
    for (let i = 0; i < cueEvents.length; i++) {
      if (cueEvents[i].time <= time) idx = i;
      else break;
    }

    if (idx !== lastCueEventIdxRef.current) {
      lastCueEventIdxRef.current = idx;

      if (idx < 0) {
        // Seeked before first event — reset everything
        setActiveLayers(new Set());
        if (fadeTimerRef.current) { clearInterval(fadeTimerRef.current); fadeTimerRef.current = null; }
        setLocalVolume(null);
        return;
      }

      const ev = cueEvents[idx];
      if (fadeTimerRef.current) { clearInterval(fadeTimerRef.current); fadeTimerRef.current = null; }

      // ── Stops ────────────────────────────────────────────────────────────
      if (ev.stops.length > 0) {
        const stopAll = ev.stops.includes("all");
        const stoppingDrum = stopAll || ev.stops.includes("drum");

        // Remove stopped layers from the set (except "drum" on fade-out — handled below)
        setActiveLayers((prev) => {
          const next = new Set(prev);
          if (stopAll) { next.clear(); }
          else { ev.stops.forEach((l) => { if (l !== "drum" || !ev.fadeOut) next.delete(l); }); }
          return next;
        });

        if (stoppingDrum) {
          if (ev.fadeOut) {
            const startVol = localVolumeRef.current ?? kit.drums.volume;
            let elapsed = 0;
            const FADE_MS = 4000, STEP_MS = 50;
            setLocalVolume(startVol);
            fadeTimerRef.current = setInterval(() => {
              elapsed += STEP_MS;
              const frac = Math.min(elapsed / FADE_MS, 1);
              setLocalVolume(startVol * (1 - frac));
              if (frac >= 1) {
                clearInterval(fadeTimerRef.current!); fadeTimerRef.current = null;
                setActiveLayers((prev) => { const next = new Set(prev); next.delete("drum"); return next; });
                setLocalVolume(null);
              }
            }, STEP_MS);
          } else {
            setLocalVolume(null);
          }
        }
      }

      // ── Starts ───────────────────────────────────────────────────────────
      if (ev.starts.length > 0) {
        const startingDrum = ev.starts.includes("drum");

        // Add non-drum layers immediately; drum handled below for fade support
        setActiveLayers((prev) => {
          const next = new Set(prev);
          ev.starts.forEach((l) => { if (l !== "drum" || !ev.fadeIn) next.add(l); });
          return next;
        });

        if (startingDrum) {
          if (ev.fadeIn) {
            const targetVol = kit.drums.volume;
            setLocalVolume(0);
            setActiveLayers((prev) => new Set([...prev, "drum"]));
            let elapsed = 0;
            const FADE_MS = 4000, STEP_MS = 50;
            fadeTimerRef.current = setInterval(() => {
              elapsed += STEP_MS;
              const frac = Math.min(elapsed / FADE_MS, 1);
              setLocalVolume(targetVol * frac);
              if (frac >= 1) {
                clearInterval(fadeTimerRef.current!); fadeTimerRef.current = null;
                setLocalVolume(null);
              }
            }, STEP_MS);
          }
          // non-fade drum already added above
        }
      }
    }
  }, [time, playbackOpen, cueEvents, kit.drums.volume]);

  const seekToLine = useCallback(
    (sectionIndex: number, lineIndex: number) => {
      const cueIndex = timeline.lineCue.get(lineKey(sectionIndex, lineIndex));
      if (cueIndex === undefined) return;
      seek(timeline.cues[cueIndex].start);
    },
    [timeline, seek]
  );

  // Adding a part of the song: an empty section with one blank line to tap.
  const addSection = (type: SectionType, label: string) => {
    if (sectionAfter === null) return;
    const at = sectionAfter + 1;
    setSectionAfter(null);
    applySheetEdit((sections) => {
      const next = [...sections];
      next.splice(at, 0, { id: crypto.randomUUID(), type, label, content: "", notes: "" });
      return next;
    }, "Couldn't add that section — check your connection and try again.");
    // Straight into typing it, which is what adding a chorus is really for.
    // The new section already has one empty line, so the caret goes there
    // rather than into a second blank one under it.
    setLineFocus({ sectionIndex: at, lineIndex: 0 });
  };

  // Replace Chord: every [from] in the song made [to], as one edit.
  const [replaceOpen, setReplaceOpen] = useState(false);
  const replaceAll = (from: string, to: string) =>
    applySheetEdit(
      (sections) => sections.map((s) => ({ ...s, content: replaceChord(s.content ?? "", from, to) })),
      "Couldn't replace that chord — check your connection and try again."
    );

  // Voice mode: each spoken phrase goes to the end of the Brain Dump section.
  // Making that section puts a new first section in, which moves every other
  // section down one, so a line open for typing is closed rather than left
  // pointing at the wrong section.
  const handlePhrase = (phrase: string) => {
    const hasDump = latestSheet.current?.sections.some((s) => s.label.trim().toLowerCase() === DUMP_LABEL.toLowerCase());
    if (!hasDump) {
      setLineFocus(null);
      setLineDraft(null);
      setLineActive(null);
    }
    applySheetEdit(
      (sections) => addToBrainDumpSections(sections, phrase, () => crypto.randomUUID()),
      "Couldn't save what you said — check your connection and try again."
    );
  };

  // Taking a part out of the song. A section with lines in it asks first,
  // since its lyrics go with it; an empty one just goes.
  const deleteSection = (index: number) => {
    const section = latestSheet.current?.sections[index];
    if (!section) return;
    const name = section.label || section.type;
    if ((section.content ?? "").trim() && !window.confirm(`Delete ${name} and its lines?`)) return;
    // Anything pointing at a section by its place would point at the wrong one now.
    setLineFocus(null);
    setLineDraft(null);
    setLineActive(null);
    setSectionEdit(null);
    setSectionAfter(null);
    applySheetEdit(
      (sections) => sections.filter((_, i) => i !== index),
      "Couldn't delete that section — check your connection and try again."
    );
  };

  // Renaming a part of the song where it is read: the badge over each section
  // is the handle, so nothing has to be retyped as [Chorus] to fix a name.
  const renameSection = (type: SectionType, label: string) => {
    if (sectionEdit === null) return;
    const index = sectionEdit;
    setSectionEdit(null);
    applySheetEdit(
      (sections) => sections.map((section, i) => (i === index ? { ...section, type, label } : section)),
      "Couldn't rename that section — check your connection and try again."
    );
  };

  /**
   * Write a version of the song. Returns false when the update touched no row,
   * which is RLS turning down an edit to someone else's song.
   */
  const persistSheet = async (next: LeadSheet): Promise<boolean> => {
    const sb = createClient()!;
    const { data, error } = await sb
      .from("lead_sheets")
      .update({ title: next.title, capo: next.capo ?? null, sections: next.sections, updated_at: next.updated_at })
      .eq("id", id)
      .select("id");
    if (error) throw error;
    if (!data || data.length === 0) return false;
    await cacheSheet(next);
    // A line fixed on stage belongs in History like one typed in the editor.
    // It rides along after the save, so a failed snapshot never costs the edit.
    snapshotRevision(sb, id, serializeSheet(next)).catch(() => {});
    return true;
  };

  /** Every line of the song, section by section, ready to be spliced. */
  const linesOf = (sections: Section[]) => sections.map((s) => (s.content ?? "").split("\n"));

  // Dropped somewhere new: pull the line out of where it was and put it back in
  // at the other end. Within a section that's a reorder; across two it's a move,
  // and the drop side decided whether it lands above or below the line it hit.
  // The line lands where it was dropped straight away; the save follows.
  const moveLine = (from: LinePos, to: LinePos) => {
    applySheetEdit((sections) => {
      const lines = linesOf(sections);
      const source = lines[from.sectionIndex];
      const target = lines[to.sectionIndex];
      if (!source || !target) return null;
      const [text] = source.splice(from.lineIndex, 1);
      if (text === undefined) return null;
      const at = Math.max(0, Math.min(target.length, to.lineIndex));
      target.splice(at, 0, text);
      return sections.map((section, i) => ({ ...section, content: lines[i].join("\n") }));
    }, "Couldn't move that line — check your connection and try again.");
  };

  /**
   * A line that reads as a header — [Chorus] on its own, not a chord — isn't a
   * lyric at all: it starts a new part of the song, and everything below it in
   * the section belongs to that part. Same reading the text editor gives it,
   * so a song says the same thing whichever end it was typed from.
   */
  const splitAtHeader = (
    sections: Section[],
    sectionIndex: number,
    lineIndex: number,
    insert: boolean,
    label: string
  ) => {
    const source = sections[sectionIndex];
    const lines = (source.content ?? "").split("\n");
    // On an edit the header line replaced a lyric, which the new heading is
    // now standing in for; on an insert there was never a line there.
    if (!insert) lines.splice(lineIndex, 1);
    const before = lines.slice(0, lineIndex);
    const after = lines.slice(lineIndex);
    const created: Section = {
      id: crypto.randomUUID(),
      type: inferSectionType(label),
      label,
      content: after.join("\n"),
      notes: "",
    };
    const next = [...sections];
    // A section left with nothing at all goes; one with lines or a performance
    // note above the split keeps both.
    const replaced = before.length === 0 && !source.notes;
    if (replaced) next.splice(sectionIndex, 1, created);
    else next.splice(sectionIndex, 1, { ...source, content: before.join("\n") }, created);
    return {
      sections: next,
      newIndex: replaced ? sectionIndex : sectionIndex + 1,
      newLineIndex: after.length,
      label,
    };
  };

  /**
   * Every edit in edit-lines mode — a line typed, deleted or dragged, a
   * section added or renamed, the title or capo changed — shows on the sheet at once and is written
   * behind the scenes. Each edit reads the sheet as the last edit left it, not
   * as the last render saw it, and the writes go out one after another, so
   * quick edits in a row can't lose one another.
   *
   * If a write fails, the sheet flips back to the last version the server
   * took, every edit still waiting behind it is dropped (each one was built on
   * the edit that failed), and a toast says what happened.
   */
  const latestSheet = useRef<LeadSheet | null>(null);
  useEffect(() => {
    latestSheet.current = sheet;
  }, [sheet]);
  const sheetWrites = useRef<Promise<void>>(Promise.resolve());
  /** The last version known to be on the server, while edits are in flight. */
  const savedSheet = useRef<LeadSheet | null>(null);
  const pendingWrites = useRef(0);
  /** Bumped by a failure, so the edits queued behind it know to stand down. */
  const editGeneration = useRef(0);

  /**
   * Undo and redo for those edits: each one keeps the title, capo and sections
   * it replaced, and undoing is just another edit that puts them back, saved
   * the same way. A failed save clears both stacks, since the sheet has
   * already jumped back to what the server holds and the stacks no longer
   * describe a path to it. History lasts as long as this page is open on
   * this song.
   */
  const undoStack = useRef<SongSnapshot[]>([]);
  const redoStack = useRef<SongSnapshot[]>([]);
  const [historyDepth, setHistoryDepth] = useState({ undo: 0, redo: 0 });
  const syncHistory = () => setHistoryDepth({ undo: undoStack.current.length, redo: redoStack.current.length });
  useEffect(() => {
    undoStack.current = [];
    redoStack.current = [];
    setHistoryDepth({ undo: 0, redo: 0 });
  }, [id]);

  const applySheetEdit = (
    edit: (sections: Section[]) => Section[] | null,
    failure: string
  ) =>
    applySongEdit((base) => {
      const sections = edit(base.sections);
      return sections ? { sections } : null;
    }, failure);

  /** Same as applySheetEdit, for any of the fields persistSheet writes: the title and capo too. */
  const applySongEdit = (
    edit: (base: LeadSheet) => Partial<SongSnapshot> | null,
    failure: string,
    history: "edit" | "undo" | "redo" = "edit"
  ) => {
    const base = latestSheet.current;
    if (!base) return;
    const change = edit(base);
    if (!change) return;
    const before: SongSnapshot = { title: base.title, capo: base.capo, sections: base.sections };
    if (history === "undo") redoStack.current.push(before);
    else {
      undoStack.current.push(before);
      if (undoStack.current.length > MAX_UNDO) undoStack.current.shift();
      if (history === "edit") redoStack.current = [];
    }
    syncHistory();
    const next: LeadSheet = { ...base, ...change, updated_at: new Date().toISOString() };
    // Nothing in flight means what's on screen is what the server has.
    if (pendingWrites.current === 0) savedSheet.current = base;
    pendingWrites.current += 1;
    const generation = editGeneration.current;
    latestSheet.current = next;
    setSheet(next);
    sheetWrites.current = sheetWrites.current.then(async () => {
      try {
        if (generation !== editGeneration.current) return;
        let message: string | null = null;
        try {
          if (await persistSheet(next)) {
            savedSheet.current = next;
            return;
          }
          message = "This song belongs to someone else, so it can't be edited here.";
        } catch {
          message = failure;
        }
        editGeneration.current += 1;
        undoStack.current = [];
        redoStack.current = [];
        syncHistory();
        const back = savedSheet.current ?? base;
        latestSheet.current = back;
        setSheet(back);
        showEditError(message);
      } finally {
        pendingWrites.current -= 1;
      }
    });
  };

  /**
   * Step back or forward through the edits. A line or section open for typing
   * is closed first: what it points at may not be there after the jump.
   */
  const stepHistory = (direction: "undo" | "redo") => {
    const snapshot = (direction === "undo" ? undoStack : redoStack).current.pop();
    if (!snapshot) return;
    setLineFocus(null);
    setLineDraft(null);
    setLineActive(null);
    setSectionEdit(null);
    setSectionAfter(null);
    applySongEdit(
      () => snapshot,
      direction === "undo"
        ? "Couldn't undo that — check your connection and try again."
        : "Couldn't redo that — check your connection and try again.",
      direction
    );
  };
  const stepHistoryRef = useRef(stepHistory);
  useEffect(() => {
    stepHistoryRef.current = stepHistory;
  });
  // Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) anywhere on the song, except
  // in a field being typed in, where the keys undo the typing instead.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey || e.defaultPrevented) return;
      const key = e.key.toLowerCase();
      const redo = (key === "z" && e.shiftKey) || (key === "y" && !e.shiftKey);
      if (key !== "z" && !redo) return;
      const el = e.target as HTMLElement | null;
      if (el?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      stepHistoryRef.current(redo ? "redo" : "undo");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  /**
   * Take a line out of the song — the bin beside it, or emptying it. The gap
   * isn't kept, since it would only be a blank line to tap past next time.
   * `expected` is what the line should say; if a save that landed first moved
   * something else into this spot, nothing is deleted.
   */
  const removeLine = ({ sectionIndex, lineIndex }: LinePos, expected?: string) => {
    applySheetEdit((sections) => {
      const section = sections[sectionIndex];
      if (!section) return null;
      const lines = (section.content ?? "").split("\n");
      if (lineIndex >= lines.length) return null;
      if (expected !== undefined && lines[lineIndex] !== expected) return null;
      lines.splice(lineIndex, 1);
      return sections.map((s, i) => (i === sectionIndex ? { ...s, content: lines.join("\n") } : s));
    }, "Couldn't remove that line — check your connection and try again.");
  };

  /**
   * A line left or entered in place. The same rules the line sheet had: an
   * emptied line is deleted, a new one left empty is never made, and a lone
   * [Chorus] starts a new part of the song. `andAnother` (Enter) opens a new
   * line underneath.
   */
  const commitLine = (pos: LinePos, text: string, insert: boolean, andAnother: boolean) => {
    const { sectionIndex, lineIndex } = pos;
    const stored = (latestSheet.current?.sections[sectionIndex]?.content ?? "").split("\n")[lineIndex];
    if (text.trim() === "") {
      if (!insert && stored !== undefined && stored.trim() !== "") removeLine(pos, stored);
      // Whatever was under a deleted line has moved up into its place, so
      // carrying on means the same index again.
      const gone = !insert && stored !== undefined && stored.trim() !== "";
      setLineDraft(andAnother ? { sectionIndex, lineIndex: gone || insert ? lineIndex : lineIndex + 1 } : null);
      return;
    }
    if (!insert && text === stored) {
      setLineDraft(andAnother ? { sectionIndex, lineIndex: lineIndex + 1 } : null);
      return;
    }
    const header = asSectionHeader(text);
    let split: ReturnType<typeof splitAtHeader> | null = null;
    applySheetEdit((sections) => {
      if (!sections[sectionIndex]) return null;
      if (header !== null) {
        split = splitAtHeader(sections, sectionIndex, lineIndex, insert, header);
        return split.sections;
      }
      return sections.map((section, i) => {
        if (i !== sectionIndex) return section;
        const lines = (section.content ?? "").split("\n");
        if (insert) lines.splice(lineIndex, 0, text);
        else lines[lineIndex] = text;
        return { ...section, content: lines.join("\n") };
      });
    }, "Couldn't save that line — check your connection and try again.");
    // Carrying on: after a header that's the first line of the part it just
    // started, otherwise the next line down.
    const made = split as ReturnType<typeof splitAtHeader> | null;
    if (!andAnother) setLineDraft(null);
    else if (made) setLineDraft({ sectionIndex: made.newIndex, lineIndex: made.newLineIndex });
    else setLineDraft({ sectionIndex, lineIndex: lineIndex + 1 });
  };

  const lineEditing: LineEditing = {
    draft: lineDraft,
    focus: lineFocus,
    onFocused: () => {
      if (lineFocus) setLineActive(lineFocus);
      setLineFocus(null);
    },
    active: lineActive,
    onOpen: (pos) => {
      setLineDraft(null);
      setLineActive(pos);
    },
    onClose: () => setLineActive(null),
    onCommit: commitLine,
    onDelete: (pos, expected) => {
      setLineActive(null);
      removeLine(pos, expected);
    },
    onDraft: (pos) => setLineDraft(pos),
    onStep: (pos, dir, text, caretX) => {
      const sections = latestSheet.current?.sections ?? [];
      const stored = (sections[pos.sectionIndex]?.content ?? "").split("\n")[pos.lineIndex];
      const removed = text.trim() === "" && stored !== undefined && stored.trim() !== "";
      const next = stepLine(sections.map((s) => s.content ?? ""), pos, dir, removed);
      if (!next) return false;
      // Keep the caret's column: open the next line where it sits on screen.
      const row = document.querySelector(`[${LINE_POS_ATTR}="${next.sectionIndex}:${next.lineIndex}"]`);
      if (row && caretX !== null) {
        const r = row.getBoundingClientRect();
        openLineAt(caretX, r.top + r.height / 2);
      }
      commitLine(pos, text, false, false);
      setLineActive(next);
      return true;
    },
    onDiscardDraft: () => setLineDraft(null),
    onMoveChord: (from, chord, drop) => {
      const offsetIn = (line: string) => storedDropOffset(line, drop.lyric, drop.lyricBefore, drop.chordsBefore);
      applySheetEdit((sections) => {
        const contents = sections.map((s) => s.content ?? "");
        const next =
          "index" in chord
            ? moveChordBetweenLines(contents, from, chord.index, drop.pos, offsetIn)
            : placeChordFromText(contents, from, chord.text, chord.token, drop.pos, offsetIn);
        return next ? sections.map((s, i) => (next[i] === contents[i] ? s : { ...s, content: next[i] })) : null;
      }, "Couldn't move that chord — check your connection and try again.");
    },
  };

  const songEditing: SongEditing = {
    onTitle: (title) =>
      applySongEdit((base) => (base.title === title ? null : { title }), "Couldn't rename the song — check your connection and try again."),
    onCapo: (capo) =>
      applySongEdit((base) => ((base.capo ?? null) === capo ? null : { capo }), "Couldn't change the capo — check your connection and try again."),
  };

  /** The text of a line being dragged, for the card that follows the finger. */
  const lineTextAt = useCallback(
    ({ sectionIndex, lineIndex }: LinePos) =>
      (sheet?.sections[sectionIndex]?.content ?? "").split("\n")[lineIndex] ?? "",
    [sheet]
  );

  const closePlayback = () => {
    stop();
    setPlaybackOpen(false);
  };

  // Arriving from the editor's Play button: open the transport once the sheet
  // (and therefore the timeline) is loaded, then start rolling as soon as the
  // clock is live — with a video, that's once the player has loaded.
  useEffect(() => {
    if (!autoPlay || !hasTiming) return;
    if (!playbackOpen) {
      setPlaybackOpen(true);
      seek(0);
      return;
    }
    if (!playback.ready) return;
    setAutoPlay(false);
    toggle();
  }, [autoPlay, hasTiming, playbackOpen, playback.ready, seek, toggle]);

  // Keep the current line on screen. Scrolling only on cue changes means the
  // page stays still while a line is being sung.
  useEffect(() => {
    if (!playbackOpen || !follow || activeCueIndex === null) return;
    const el = document.querySelector("[data-active-cue]");
    el?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [activeCueIndex, playbackOpen, follow]);

  useEffect(() => {
    if (user) loadSheet();
  }, [user, id]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setAutoPlay(params.get("play") === "1");
    // The Freeform page's own "Edit lines" segment lands here with this —
    // same door the old "Edit Lines" sidebar toggle used, just reachable
    // from the other page too now that the switch is shared chrome.
    if (params.get("mode") === "lines") setEditMode(true);
  }, [id]);

  const handleCopyText = async () => {
    if (!sheet) return;
    await navigator.clipboard.writeText(getPlainText(sheet));
  };

  const isPrivate = (sheet?.visibility ?? "private") === "private";

  /** The share link was copied, by the button or out of the field. */
  const handleLinkCopied = async () => {
    track("share", { method: "link", content_type: "song", item_id: id });
    // A private song's share link opens for nobody, so sharing it is what
    // makes it unlisted.
    if (!isPrivate) return;
    // Shown at once, and put back if it does not save.
    setSheet((prev) => (prev ? { ...prev, visibility: "unlisted" } : prev));
    try {
      const { error } = await createClient()!.from("lead_sheets").update({ visibility: "unlisted" }).eq("id", id);
      if (error) throw error;
    } catch {
      // Offline or not the owner — the link is copied anyway; the picker on
      // the library page is where visibility ultimately gets fixed up.
      setSheet((prev) => (prev ? { ...prev, visibility: "private" } : prev));
    }
  };

  /**
   * Revisions, from the song's own bar. Restoring one is an edit of the whole
   * text, which is the editor's to save: it is queued the way the editor
   * queues its own unsaved text, on top of the copy this device holds, and
   * the editor opens with it and saves it like anything typed there.
   */
  const [revisionsOpen, setRevisionsOpen] = useState(false);
  const restoreRevision = async (text: string) => {
    if (!sheet) return;
    const base = (await getCachedSheet(id).catch(() => null))?.updated_at ?? sheet.updated_at;
    await queuePendingEdit(id, text, sheet.capo ?? null, base);
    goTo(router, `/music/songwriter/${id}/edit`);
  };

  const [deleting, setDeleting] = useState(false);
  /**
   * Back to the library, with the song already out of it and an Undo there
   * for a few seconds before the delete is sent (deleteLater.ts).
   */
  const handleDelete = () => {
    if (!sheet || deleting) return;
    // Offline the delete could not be sent when its time came, and the song
    // would only come back.
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      alert("Couldn't delete this song. Check your connection and try again.");
      return;
    }
    setDeleting(true);
    scheduleDelete(id, sheet.title);
    goTo(router, "/music/songwriter");
  };

  const updateFontScale = (next: number) => {
    const clamped = Math.min(MAX_SCALE, Math.max(MIN_SCALE, next));
    setFontScale(clamped);
    try {
      localStorage.setItem(`leadSheet:${id}:fontScale`, String(clamped));
    } catch {}
  };

  const updateColumnCount = (next: number) => {
    const clamped = Math.min(MAX_COLUMN_COUNT, Math.max(MIN_COLUMN_COUNT, next));
    setColumnCount(clamped);
    try {
      localStorage.setItem(`leadSheet:${id}:columnCount`, String(clamped));
    } catch {}
  };

  // The tempo here is the song's tempo, so changing it here writes back to
  // the sheet — debounced, since it moves a beat at a time on the +/- buttons.
  const updateBpm = (next: number) => {
    const clamped = clampBpm(next);
    setBpm(clamped);
    setSheet((prev) => (prev ? { ...prev, tempo: clamped } : prev));
    if (bpmSaveTimer.current) clearTimeout(bpmSaveTimer.current);
    bpmSaveTimer.current = setTimeout(async () => {
      try {
        // The cached copy takes the same timestamp, so the editor opening it
        // next builds on the row as it now stands.
        const updated_at = new Date().toISOString();
        await createClient()!.from("lead_sheets").update({ tempo: clamped, updated_at }).eq("id", id);
        if (sheet) await cacheSheet({ ...sheet, tempo: clamped, updated_at });
      } catch {
        // Offline or not the owner — playback still runs at the new tempo.
      }
    }, 800);
  };

  useEffect(() => () => { if (bpmSaveTimer.current) clearTimeout(bpmSaveTimer.current); }, []);
  useEffect(() => () => { if (editErrorTimer.current) clearTimeout(editErrorTimer.current); }, []);

  /**
   * The kit is part of how the song is played, so it rides along on the sheet's
   * metadata rather than living on this device — someone opening the sheet on
   * stage gets the same beat and the same voices.
   *
   * Written back under the keys it was read from, which is what keeps the
   * `Drums:` line in the song text working unchanged. Debounced
   * like the tempo, because a level slider fires on every pixel of a drag.
   */
  const updateKit = (next: KitSettings) => {
    setKit(next);
    const patch = kitToMetadata(next);
    setSheet((prev) => (prev ? { ...prev, metadata: { ...prev.metadata, ...patch } } : prev));
    if (kitSaveTimer.current) clearTimeout(kitSaveTimer.current);
    kitSaveTimer.current = setTimeout(async () => {
      const metadata = { ...sheet?.metadata, ...patch };
      try {
        const updated_at = new Date().toISOString();
        await createClient()!.from("lead_sheets").update({ metadata, updated_at }).eq("id", id);
        if (sheet) await cacheSheet({ ...sheet, metadata, updated_at });
      } catch {
        // Offline or not the owner — the kit still plays with the new settings.
      }
    }, 800);
  };

  useEffect(() => () => { if (kitSaveTimer.current) clearTimeout(kitSaveTimer.current); }, []);

  /**
   * Labels, edited from the chips in the song's bar. Saved at once, on the
   * same metadata the library writes; the list of labels already in use comes
   * from this device's copy of the library, read when the dialog opens.
   */
  const [labelsOpen, setLabelsOpen] = useState(false);
  const [knownLabels, setKnownLabels] = useState<string[]>([]);
  const openLabels = useCallback(() => {
    setLabelsOpen(true);
    getCachedSheetList()
      .then((list) => setKnownLabels(allLabels(list ?? [])))
      .catch(() => {});
  }, []);
  /** The chip in the song's bar: public goes private, anything else goes public. Shown at once, put back if it does not save. */
  const toggleVisibility = async () => {
    if (!sheet) return;
    const before: Visibility = sheet.visibility ?? "private";
    const visibility: Visibility = before === "public" ? "private" : "public";
    setSheet((prev) => (prev ? { ...prev, visibility } : prev));
    try {
      const { error } = await createClient()!.from("lead_sheets").update({ visibility }).eq("id", id);
      if (error) throw error;
      await cacheSheet({ ...sheet, visibility });
    } catch {
      setSheet((prev) => (prev ? { ...prev, visibility: before } : prev));
      showEditError("Couldn't change who can see this song: check your connection and try again.");
    }
  };

  const saveLabels = async (labels: string) => {
    if (!sheet) return;
    const metadata = { ...sheet.metadata, labels };
    const next = { ...sheet, metadata };
    setSheet(next);
    try {
      const { error } = await createClient()!.from("lead_sheets").update({ metadata }).eq("id", id);
      if (error) throw error;
      await cacheSheet(next);
    } catch {
      setSheet((prev) => (prev ? { ...prev, metadata: sheet.metadata } : prev));
      showEditError("Couldn't save those labels: check your connection and try again.");
    }
  };

  /**
   * Progressions pinned to the song from the Progressions panel. Saved at
   * once on the sheet's metadata, like labels, so they follow the song to
   * any device; put back with a toast when the save fails.
   */
  const savePinnedProgressions = async (pinned: string[]) => {
    if (!sheet) return;
    const metadata = { ...sheet.metadata, [PINNED_KEY]: pinned };
    const next = { ...sheet, metadata };
    setSheet(next);
    try {
      const updated_at = new Date().toISOString();
      const { error } = await createClient()!.from("lead_sheets").update({ metadata, updated_at }).eq("id", id);
      if (error) throw error;
      await cacheSheet({ ...next, updated_at });
    } catch {
      setSheet((prev) => (prev ? { ...prev, metadata: sheet.metadata } : prev));
      showEditError("Couldn't save that pin: check your connection and try again.");
    }
  };

  const updateColumnWidthVw = (next: number) => {
    const clamped = Math.min(MAX_COLUMN_WIDTH_VW, Math.max(MIN_COLUMN_WIDTH_VW, next));
    setColumnWidthVw(clamped);
    try {
      localStorage.setItem(`leadSheet:${id}:columnWidthVw`, String(clamped));
    } catch {}
  };

  async function loadSheet() {
    setLoading(true);
    const show = (row: LeadSheet) => {
      setSheet({ ...row, sections: row.sections.map(migrateSection) });
      setBpm(row.tempo ? clampBpm(row.tempo) : DEFAULT_BPM);
      setKit(kitFromMetadata(row.metadata));
    };
    // The device's copy first, so a song opened before draws at once; the
    // server's copy replaces it only if it is newer, which leaves anything
    // started in the meantime alone when nothing changed elsewhere.
    const cached = await getCachedSheet(id).catch(() => null);
    if (cached) {
      show(cached);
      setLoading(false);
    }
    // A save from the editor, or the insert of a song made a moment ago, may
    // still be on the wire; the copy above already has it. Wait for it
    // before asking the server, which would otherwise answer with the row
    // from just before. A failed insert means there is no song.
    if (!(await writeSettled(id))) {
      forgetWrite(id);
      await forgetSheet(id).catch(() => {});
      alert("Couldn't create that song. Check your connection and try again.");
      goTo(router, "/music/songwriter");
      return;
    }
    try {
      const { data, error } = await createClient()!.from("lead_sheets").select("*").eq("id", id).single();
      if (error) throw error;
      if (data) {
        if (!cached || data.updated_at !== cached.updated_at) show(data);
        setOffline(false);
        await cacheSheet(data);
      }
    } catch {
      if (cached) setOffline(true);
    }
    setLoading(false);
  }

  if (authLoading || loading) {
    return (
      <div className='flex flex-col flex-1 min-h-0 bg-surface-base'>
        <div className='flex flex-col flex-1 min-h-0 p-2 sm:p-4'>
          <div className='flex flex-col flex-1 min-h-0 rounded-none border-none overflow-hidden'>
            <div className='flex-1 flex items-center justify-center text-ink-muted text-ink-muted'>Loading...</div>
          </div>
        </div>
      </div>
    );
  }

  if (!user || !sheet) {
    return (
      <div className='flex flex-col flex-1 min-h-0 bg-surface-base'>
        <div className='flex flex-col flex-1 min-h-0 p-2 sm:p-4'>
          <div className='flex flex-col flex-1 min-h-0 rounded-none border-none overflow-hidden'>
            <div className='flex-1 flex items-center justify-center text-ink-muted text-ink-muted'>Sheet not found.</div>
          </div>
        </div>
      </div>
    );
  }

  // The reference's "drums" panel — now the kit's actual pattern grid,
  // tempo and volume, inlined directly rather than a dialog's summary row.
  // Only mounted while open, so its code is fetched the first time it is.
  const drumsPanel = drumsOpen && (
    <PreviewSidebar
      open={drumsOpen}
      // Only ever called with false — the backdrop click that dismisses the
      // overlay on a narrow screen. A real close, so it persists.
      onOpenChange={() => closeDrums()}
      offline={offline}
      columnCount={columnCount}
      onColumnCountChange={updateColumnCount}
      columnWidthVw={columnWidthVw}
      onColumnWidthVwChange={updateColumnWidthVw}
      transposeSteps={transposeSteps}
      onTransposeStepsChange={setTransposeSteps}
      bpm={bpm}
      onBpmChange={updateBpm}
      kit={kit}
      onKitChange={updateKit}
      kitPlaying={kitPlaying}
      onKitPlayingChange={setKitPlaying}
      songTitle={sheet?.title ?? null}
    />
  );

  const pinnedProgressions = pinnedFromMetadata(sheet.metadata);
  const progressionsPanel = progressionsOpen && (
    <ProgressionsPanel
      onClose={closeProgressions}
      songKey={sheet.key}
      transposeSteps={transposeSteps}
      capo={sheet.capo ?? 0}
      pinned={pinnedProgressions}
      onPinnedChange={(next) => void savePinnedProgressions(next)}
    />
  );


  // Left out of fullscreen on purpose: that mode's job is to clear every
  // bit of chrome but the sheet. Fullscreen keeps its own exit button in
  // the corner of the sheet, and Escape leaves it too.
  const isOwner = Boolean(user && (sheet as LeadSheet & { user_id?: string }).user_id === user.id);
  const shareUrl = `${typeof window === "undefined" ? "" : window.location.origin}/music/songwriter/share/${id}`;
  const topBar = (
    <TopBar
      mode={editMode ? "lines" : "play"}
      onModeChange={(next) => {
        if (next === "free") {
          goTo(router, `/music/songwriter/${id}/edit`);
          return;
        }
        if (next === "lines") setEditMode(true);
        else leaveEditMode();
      }}
      rightSlot={
        <>
        {!editMode && (
          <div className={styles.sizectl} role='group' aria-label='Text size'>
            <Button
              data-track='songwriter.preview.smaller-text'
              variant='secondary'
              size='lg'
              onClick={() => { setAutoFit(false); updateFontScale(fontScale - 10); }}
              disabled={fontScale <= MIN_SCALE}
              aria-label='Smaller text'
            >
              A−
            </Button>
            <Button data-track='songwriter.preview.fit' variant='secondary' size='lg'
              onClick={() => setAutoFit(true)}
              aria-pressed={autoFit}
            >
              Fit
            </Button>
            <Button data-track='songwriter.preview.larger-text' variant='secondary' size='lg'
              onClick={() => { setAutoFit(false); updateFontScale(fontScale + 10); }}
              disabled={fontScale >= MAX_SCALE}
              aria-label='Larger text'
            >
              A+
            </Button>
          </div>
        )}
        {/* Talk, and it lands in the song's Brain Dump section: while
            reading the song or editing its lines. Kept in the same place in
            both, so switching modes doesn't stop it listening. */}
        {isOwner && <VoiceDump onPhrase={handlePhrase} floating />}
        </>
      }
      drumsOpen={drumsOpen}
      onDrumsToggle={toggleDrums}
      drumsPlaying={kitPlaying}
      progressionsOpen={progressionsOpen}
      onProgressionsToggle={toggleProgressions}
      progressionsPinned={pinnedProgressions.length}
      onFullscreen={() => setFullscreen(true)}
      onBackToSongs={() => goTo(router, "/music/songwriter")}
      recordHref={`/music/recorder?song=${id}`}
      share={
        <>
          <CommentsReview
            store={comments}
            sections={sheet.sections}
            user={user}
            ownerId={(sheet as LeadSheet & { user_id?: string }).user_id ?? user?.id ?? null}
          />
          {isOwner && (
            <Button
              data-track='songwriter.preview.replace-chord'
              variant='secondary'
              size='lg'
              onClick={() => setReplaceOpen((open) => !open)}
              aria-pressed={replaceOpen}
              aria-label='Replace chord'
              title='Replace every instance of a chord'
              data-testid='replace-chord'
            >
              <Replace className='w-5 h-5' />
              <span className={styles.hideSm}>Replace Chord</span>
            </Button>
          )}
          {isOwner && (
            <Button
              data-track='songwriter.preview.revisions'
              variant='secondary'
              size='lg'
              onClick={() => setRevisionsOpen(true)}
              disabled={offline}
              aria-label='Revisions'
              title={offline ? "Reconnect to see this song's revisions" : "Revisions"}
              data-testid='revisions'
            >
              <History className='w-5 h-5' />
              <span className={styles.hideSm}>Revisions</span>
            </Button>
          )}
          {isOwner && <FeedbackButton song={sheet} />}
          <ShareMenu
            url={shareUrl}
            isPrivate={isPrivate}
            onLinkCopied={() => void handleLinkCopied()}
            onCopyText={handleCopyText}
            onPrint={() => printSong(sheet.title)}
          />
          {isOwner && (
            <Button
              data-track='songwriter.preview.delete-song'
              variant='secondary'
              size='lg'
              onClick={() => void handleDelete()}
              disabled={deleting || offline}
              aria-label='Delete song'
              title={offline ? "Reconnect to delete this song" : "Delete song"}
              data-testid='delete-song'
            >
              <Trash2 className='w-5 h-5' />
              <span className={styles.hideSm}>{deleting ? "Deleting…" : "Delete"}</span>
            </Button>
          )}
        </>
      }
    />
  );

  return (
    <>
      {/* Print-only view: chrome-free layout that only renders when printing.
          The screen view below is hidden via print:hidden so only this prints. */}
      <div data-track-view='songwriter.preview.page' className='hidden print:block' style={{ background: "#fff", color: "var(--ds-palette-light-foreground)" }}>
        <div className='leadsheet-force-light max-w-3xl mx-auto px-2 py-4' style={{ fontSize: `${fontScale}%` }}>
          <SheetContent
            sheet={sheet}
            fullscreen={false}
            transposeSteps={transposeSteps}
            afterBar={<PrintChords sheet={sheet} transposeSteps={transposeSteps} />}
          />
        </div>
      </div>

      {performing && (
        <PerformanceView
          song={sheetToSong(sheet)}
          songId={id}
          view={{ transpose: transposeSteps, capo: sheet.capo ?? 0 }}
          onExit={() => setPerforming(false)}
        />
      )}

      {revisionsOpen && (
        <RevisionHistory
          sheetId={id}
          currentRawText={serializeSheet(sheet)}
          onRestore={(text) => void restoreRevision(text)}
          onClose={() => setRevisionsOpen(false)}
        />
      )}

      {labelsOpen && (
        <LabelsDialog sheet={sheet} suggestions={knownLabels} onSave={(labels) => void saveLabels(labels)} onClose={() => setLabelsOpen(false)} />
      )}

      {/* Screen view */}
      <div className='print:hidden flex flex-col flex-1 min-h-0'>
        {editMode && (
          <EditModeDone
            onDone={leaveEditMode}
            onUndo={() => stepHistory("undo")}
            onRedo={() => stepHistory("redo")}
            canUndo={historyDepth.undo > 0}
            canRedo={historyDepth.redo > 0}
          />
        )}
        {fullscreen ? (
          <div className='fixed inset-0 z-50 flex bg-surface-base'>
            <div className='relative flex flex-col flex-1 min-w-0'>
              <Button
                data-track='songwriter.preview.exit-fullscreen'
                variant='secondary'
                size='lg'
                onClick={() => setFullscreen(false)}
                aria-label='Exit fullscreen'
                title='Exit fullscreen (Esc)'
                data-testid='exit-fullscreen'
                className='absolute right-3 top-6 z-10 w-11 px-0'
              >
                <Minimize2 className='w-5 h-5' />
              </Button>
              <div className='flex-1 overflow-y-auto overflow-x-hidden'>
                {/* Room on the right for the exit button, so it never covers the song's bar. */}
                <div className='w-full py-8 pl-6 pr-[4.25rem] sm:pl-8' style={{ fontSize: `${fontScale}%` }}>
                  <LineDndProvider onMove={editMode ? moveLine : undefined} lineTextAt={lineTextAt}>
                    <SheetContent
                      sheet={sheet}
                      editing={editMode ? lineEditing : undefined}
                      onMoveLine={editMode ? moveLine : undefined}
                      onAddSection={editMode ? setSectionAfter : undefined}
                      onEditSection={editMode ? setSectionEdit : undefined}
                      onDeleteSection={editMode ? deleteSection : undefined}
                      songEditing={editMode ? songEditing : undefined}
                      fullscreen
                      columnCount={columnCount}
                      columnWidthVw={columnWidthVw}
                      transposeSteps={transposeSteps}
                      timeline={playbackOpen ? timeline : undefined}
                      activeCueIndex={activeCueIndex}
                      onSeekToLine={playbackOpen ? seekToLine : undefined}
                      bpm={bpm}
                      kit={kit}
                      onEditLabels={openLabels}
                      onToggleVisibility={isOwner ? toggleVisibility : undefined}
                    />
                  </LineDndProvider>
                </div>
                {playbackOpen && <div className='h-44' />}
              </div>
            </div>
            {drumsPanel}
            {progressionsPanel}
          </div>
        ) : (
          <div className='flex flex-col flex-1 min-h-0'>
            {topBar}
            {replaceOpen && isOwner && (
              <ReplaceChordBar
                text={sheet.sections.map((s) => s.content ?? "").join("\n")}
                onReplace={replaceAll}
                onClose={() => setReplaceOpen(false)}
              />
            )}
            {/* The reference's `.body`: the drums panel sits beside
                the sheet as its own flex column above 1100px, and as
                absolutely-positioned overlay drawers below it (see
                `.sidePanel` in the CSS module). */}
            <div className='relative flex flex-1 min-h-0 overflow-hidden'>
              <div className='flex flex-col flex-1 min-w-0'>
                {/* Scrollable content — the reference's `.stage`. The scrollbar's
                    room is reserved even when there is nothing to scroll, so a
                    fit that adds or removes the scrollbar does not change the
                    width it was measured at and set off another fit. */}
                <div ref={stageRef} className='flex-1 overflow-y-auto overflow-x-hidden [scrollbar-gutter:stable]'>
                  <div ref={sheetRef} className='w-full px-6 py-8 sm:px-8' style={{ fontSize: `${fontScale}%` }}>
                    <LineDndProvider onMove={editMode ? moveLine : undefined} lineTextAt={lineTextAt}>
                      <SheetContent
                        sheet={sheet}
                        editing={editMode ? lineEditing : undefined}
                        onMoveLine={editMode ? moveLine : undefined}
                        onAddSection={editMode ? setSectionAfter : undefined}
                        onEditSection={editMode ? setSectionEdit : undefined}
                        onDeleteSection={editMode ? deleteSection : undefined}
                        songEditing={editMode ? songEditing : undefined}
                        fullscreen={false}
                        // The same columns in edit mode: the song stays exactly
                        // where it was fitted, and only the tapped line changes.
                        columnCount={columnCount}
                        columnWidthVw={autoFit ? undefined : columnWidthVw}
                        transposeSteps={transposeSteps}
                        timeline={playbackOpen ? timeline : undefined}
                        activeCueIndex={activeCueIndex}
                        onSeekToLine={playbackOpen ? seekToLine : undefined}
                        bpm={bpm}
                        kit={kit}
                        onEditLabels={openLabels}
                        onToggleVisibility={isOwner ? toggleVisibility : undefined}
                        flowLines={autoFit}
                      />
                    </LineDndProvider>
                  </div>
                  {/* Outside sheetRef so auto-fit sizes the song alone. */}
                  {!editMode && <SongTakes songId={id} />}
                  {playbackOpen && <div className='h-44' />}
                </div>
              </div>
              {drumsPanel}
              {progressionsPanel}
            </div>
          </div>
        )}

        {/* The kit, playing. Mounted here rather than inside the designer so
            that closing the designer does not stop the music, and outside the
            sidebar so that collapsing the sidebar does not either. */}
        <KitPlayer
          kit={kit}
          layers={soundingLayers}
          bpm={bpm}
          drumVolume={localVolume}
        />

        {playbackOpen && videoLink && withVideo && !offline && (
          <YouTubePanel link={videoLink} status={video.status} mount={video.mount} />
        )}

        {editError && (
          <div
            role='alert'
            className='fixed bottom-6 left-1/2 z-[70] w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 rounded-lg border border-danger/40 bg-surface-raised px-4 py-3 text-sm font-medium text-danger shadow-xl print:hidden'
          >
            {editError}
          </div>
        )}

        {sectionAfter !== null && sheet && (
          <SectionEditor
            sections={sheet.sections}
            afterLabel={
              sheet.sections[sectionAfter]
                ? sheet.sections[sectionAfter].label || sheet.sections[sectionAfter].type
                : null
            }
            onAdd={addSection}
            onCancel={() => setSectionAfter(null)}
          />
        )}

        {sectionEdit !== null && sheet.sections[sectionEdit] && (
          <SectionEditor
            sections={sheet.sections}
            afterLabel={null}
            editing={sheet.sections[sectionEdit]}
            onAdd={renameSection}
            onCancel={() => setSectionEdit(null)}
          />
        )}

        {playbackOpen && (
          <PlaybackBar
            playback={playback}
            timeline={timeline}
            activeCue={activeCue}
            follow={follow}
            onFollowChange={setFollow}
            onClose={closePlayback}
          />
        )}
      </div>
    </>
  );
}
