"use client";

import Link from "next/link";
import { AlignLeft, ArrowLeft, Drum, Eye, ListMusic, Maximize2, Mic, PencilLine } from "lucide-react";
import { ToggleButton } from "@/app/components/ui/toggle-button";
import { Button } from "@/app/components/ui/button";
import styles from "./songwriter.module.css";

export type EditorMode = "play" | "lines" | "free";

const MODES: { id: EditorMode; label: string; icon: React.ReactNode }[] = [
  { id: "play", label: "Play", icon: <Eye className='w-[18px] h-[18px]' /> },
  { id: "lines", label: "Edit lines", icon: <PencilLine className='w-[18px] h-[18px]' /> },
  { id: "free", label: "Freeform", icon: <AlignLeft className='w-[18px] h-[18px]' /> },
];

/**
 * The bar every songwriter page shares — the reference's `.topbar`:
 * on a song, a "Back to songs" button first; then the
 * song's name (when given), the Play / Edit Lines / Freeform switch, then (on Play) the text-size stepper, then Fullscreen and the Progressions and Drums toggles.
 * Present in the same place whether you're reading the sheet, tapping
 * lines, or in the raw text editor.
 */
export default function TopBar({
  title,
  mode,
  onModeChange,
  rightSlot,
  drumsOpen,
  onDrumsToggle,
  drumsPlaying,
  progressionsOpen,
  onProgressionsToggle,
  progressionsPinned,
  onFullscreen,
  onBackToSongs,
  recordHref,
  share,
}: {
  /** Left out where the page shows the title itself (the song view's sheet bar). */
  title?: string;
  /** Omit entirely on the library page — there's no song open to switch modes on. */
  mode?: EditorMode;
  onModeChange?: (mode: EditorMode) => void;
  /** The text-size stepper — Play mode only, same gating as the reference. */
  rightSlot?: React.ReactNode;
  /** The right-hand drums panel, preview page only. */
  drumsOpen?: boolean;
  onDrumsToggle?: () => void;
  /** Shows the reference's live-dot on the Drums toggle while the loop plays. */
  drumsPlaying?: boolean;
  /** The right-hand progressions panel, preview page only. */
  progressionsOpen?: boolean;
  onProgressionsToggle?: () => void;
  /** How many progressions are pinned to the song, shown on the toggle. */
  progressionsPinned?: number;
  /** Clears everything but the sheet, preview page only. This bar goes with it. */
  onFullscreen?: () => void;
  /**
   * Puts a "Back to songs" button in the top-left corner. A handler behind a
   * real link to the list, so the edit page can keep its discard-changes guard
   * and offline navigation works, while a modified click still opens a tab.
   */
  onBackToSongs?: () => void;
  /** Opens the Recorder with this song's lyrics beside it. */
  recordHref?: string;
  /** The Share button and its menu, preview page only. */
  share?: React.ReactNode;
}) {
  return (
    <header className={styles.topbar}>
      {onBackToSongs && (
        <Button variant='ghost' size='lg' asChild>
          <a
            data-track='songwriter.top-bar.back-to-songs-songs'
            href='/music/songwriter'
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              onBackToSongs();
            }}
          >
            <ArrowLeft className='w-5 h-5' aria-hidden='true' />
            <span className={styles.hideSm}>Back to songs</span>
            <span className={styles.showSm}>Songs</span>
          </a>
        </Button>
      )}
      {title && <span className={`${styles.brand} ${styles.hideSm}`} title={title}>{title}</span>}

      {mode && onModeChange && (
        <div className={styles.segctl} role='group' aria-label='Mode'>
          {MODES.map((m) => (
            <Button data-track='songwriter.top-bar.mode-change' variant='secondary' size='lg'
              key={m.id}
              onClick={() => onModeChange(m.id)}
              aria-pressed={mode === m.id}
              aria-label={m.label}
              title={m.label}
            >
              {m.icon}
              {/* Icons alone on a tablet in portrait, so the bar stays one row. */}
              <span className={styles.hideSm}>{m.label}</span>
            </Button>
          ))}
        </div>
      )}

      <div className={styles.spacer} />

      {rightSlot}

      {share}

      {recordHref && (
        <Button asChild variant='secondary' size='lg'>
          <Link data-track='songwriter.top-bar.record-this-song' href={recordHref} aria-label='Record this song' title='Record this song' data-testid='record-song'>
            <Mic className='w-5 h-5' />
            <span className={styles.hideSm}>Record</span>
          </Link>
        </Button>
      )}

      {onFullscreen && (
        <Button data-track='songwriter.top-bar.fullscreen' variant='secondary' size='lg' onClick={onFullscreen} aria-label='Fullscreen' title='Fullscreen' data-testid='fullscreen'>
          <Maximize2 className='w-5 h-5' />
          <span className={styles.hideSm}>Fullscreen</span>
        </Button>
      )}

      {onProgressionsToggle && (
        <ToggleButton data-track='songwriter.top-bar.progressions' size='lg' pressed={!!progressionsOpen}
          onClick={onProgressionsToggle}
          aria-label='Progressions'
          data-testid='progressions-toggle'
        >
          <ListMusic className='w-5 h-5' />
          <span className={styles.hideSm}>Progressions</span>
          {!!progressionsPinned && <span className={styles.pinCount}>{progressionsPinned}</span>}
        </ToggleButton>
      )}

      {onDrumsToggle && (
        <ToggleButton data-track='songwriter.top-bar.drum-loops' size='lg' pressed={!!drumsOpen}
          onClick={onDrumsToggle}
          aria-label='Drum loops'
        >
          {drumsPlaying && <span className={styles.livedot} />}
          <Drum className='w-5 h-5' />
          <span className={styles.hideSm}>Drums</span>
        </ToggleButton>
      )}
    </header>
  );
}
