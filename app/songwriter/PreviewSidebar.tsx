"use client";

import { useRef } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Link2,
  Maximize2,
  Minimize2,
  Minus,
  Play,
  Plus,
  Printer,
  Square,
} from "lucide-react";
import { Text } from "@radix-ui/themes";
import { Button, type ButtonProps } from "@/app/components/ui/button";
import { MIN_BPM, MAX_BPM, clampBpm } from "./Tempo";
import type { KitSettings } from "./kit";
import { useKitStep } from "./KitPlayer";
import DrumControls, { KitPresetSelect } from "./DrumEditor";
import { MAX_SWING } from "./DrumMachine";
import { ControlRow, RowButton } from "./SidebarRows";
import styles from "./songwriter.module.css";

import {
  MIN_COLUMN_COUNT,
  MAX_COLUMN_COUNT,
  MIN_COLUMN_WIDTH_VW,
  MAX_COLUMN_WIDTH_VW,
} from "./previewLayout";

const COLUMN_WIDTH_VW_STEP = 5;

/** A square −/+ step button beside a value — the app's own extra controls, not reference ones. */
function StepButton(props: ButtonProps) {
  return <Button type='button' size='icon-lg' variant='secondary' {...props} />;
}

function Stepper({
  label,
  value,
  decrease,
  increase,
}: {
  label: string;
  value: React.ReactNode;
  decrease: ButtonProps;
  increase: ButtonProps;
}) {
  return (
    <ControlRow label={label}>
      <StepButton {...decrease} />
      <Text size='2' weight='medium' align='center' className='select-none whitespace-nowrap tabular-nums'>
        {value}
      </Text>
      <StepButton {...increase} />
    </ControlRow>
  );
}

/** One of the app's own extra blocks — not in the reference, so built from
 *  the app's existing Radix-themed sidebar vocabulary rather than the
 *  reference's raw `.group`/`.panel-h` (used below for the parts that are
 *  the reference, verbatim). */
function ExtraSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <Text as='div' size='1' weight='bold' color='gray' className='px-3 pt-4 pb-2 uppercase tracking-widest select-none'>
        {title}
      </Text>
      <div className='divide-y divide-line-subtle border-y border-line-subtle'>{children}</div>
    </section>
  );
}

function ColumnCountControl({ count, onChange }: { count: number; onChange: (next: number) => void }) {
  return (
    <Stepper
      label='Columns'
      value={count}
      decrease={{
        onClick: () => onChange(count - 1),
        disabled: count <= MIN_COLUMN_COUNT,
        "aria-label": "Decrease column count",
        children: <Minus className='w-4 h-4' />,
      }}
      increase={{
        onClick: () => onChange(count + 1),
        disabled: count >= MAX_COLUMN_COUNT,
        "aria-label": "Increase column count",
        children: <Plus className='w-4 h-4' />,
      }}
    />
  );
}

function ColumnWidthControl({ width, onChange }: { width: number; onChange: (next: number) => void }) {
  return (
    <Stepper
      label='Width'
      value={`${width}vw`}
      decrease={{
        onClick: () => onChange(width - COLUMN_WIDTH_VW_STEP),
        disabled: width <= MIN_COLUMN_WIDTH_VW,
        "aria-label": "Decrease column width",
        children: <Minus className='w-4 h-4' />,
      }}
      increase={{
        onClick: () => onChange(width + COLUMN_WIDTH_VW_STEP),
        disabled: width >= MAX_COLUMN_WIDTH_VW,
        "aria-label": "Increase column width",
        children: <Plus className='w-4 h-4' />,
      }}
    />
  );
}

function TransposeControl({ steps, onChange }: { steps: number; onChange: (next: number) => void }) {
  const offsetLabel = steps > 0 ? `+${steps}` : steps < 0 ? `${steps}` : "±0";
  return (
    <Stepper
      label='Transpose'
      value={offsetLabel}
      decrease={{
        onClick: () => onChange(steps - 1),
        title: "Transpose down one semitone",
        "aria-label": "Transpose down one semitone",
        children: <ArrowDown className='w-4 h-4' />,
      }}
      increase={{
        onClick: () => onChange(steps + 1),
        title: "Transpose up one semitone",
        "aria-label": "Transpose up one semitone",
        children: <ArrowUp className='w-4 h-4' />,
      }}
    />
  );
}

export interface PreviewSidebarProps {
  /** Open/close is driven by the topbar's Drums toggle now — this panel renders nothing while closed. */
  open: boolean;
  onOpenChange: (open: boolean) => void;
  offline: boolean;

  // Song
  fullscreen: boolean;
  onFullscreenChange: (next: boolean) => void;

  // Display
  columnCount: number;
  onColumnCountChange: (next: number) => void;
  columnWidthVw: number;
  onColumnWidthVwChange: (next: number) => void;
  transposeSteps: number;
  onTransposeStepsChange: (next: number) => void;

  // Audio — the reference's actual "Drum loop" panel content
  bpm: number;
  onBpmChange: (next: number) => void;
  kit: KitSettings;
  onKitChange: (next: KitSettings) => void;
  kitPlaying: boolean;
  onKitPlayingChange: (playing: boolean) => void;
  /** For the WAV's file name. */
  songTitle?: string | null;

  // Share
  copied: boolean;
  onCopy: () => void;
  shared: boolean;
  onShare: () => void;
  onPrint: () => void;
}

/**
 * The Drums panel, and the only place the kit is edited — there is no
 * separate editor dialog. From the top: the Start/Stop loop button and the
 * beat dots, a dropdown to pick the kit, the tempo with tap-tempo, then the
 * kit's whole editor (DrumControls): the beat as a step grid, each track's
 * sound, the groove, the voices, the layers and volume, and the WAV
 * download. Edits apply as they are made.
 *
 * Below that, the app's own extra groups (Display, Share) use
 * the existing Radix-themed sidebar vocabulary rather than the reference's
 * raw classes, since they're additions the reference has no version of at
 * all, not a reference behavior being reinterpreted.
 */
export default function PreviewSidebar(props: PreviewSidebarProps) {
  const { open, onOpenChange, kit, onKitChange, kitPlaying, onKitPlayingChange, bpm, onBpmChange } = props;
  const tapsRef = useRef<number[]>([]);
  // Live from the kit's own loop, so the dots follow the beat rather than
  // showing a fixed picture of one.
  const step = useKitStep();

  if (!open) return null;

  // Tap tempo — the reference's own tap(): average the gaps between taps
  // inside a 2.5s window. The app has no tap-tempo of its own to defer to,
  // so this is the reference's algorithm, ported as-is.
  function handleTap() {
    const now = performance.now();
    tapsRef.current = tapsRef.current.filter((t) => now - t < 2500);
    tapsRef.current.push(now);
    if (tapsRef.current.length >= 2) {
      const iv: number[] = [];
      for (let i = 1; i < tapsRef.current.length; i++) iv.push(tapsRef.current[i] - tapsRef.current[i - 1]);
      onBpmChange(clampBpm(60000 / (iv.reduce((a, b) => a + b, 0) / iv.length)));
    }
  }

  return (
    <>
      <div
        className={`${styles.backdrop} absolute inset-0 z-30 bg-surface-sunken/40 print:hidden`}
        onClick={() => onOpenChange(false)}
        aria-hidden='true'
      />
      <aside aria-label='Drum loops' className={`${styles.sidePanel} ${styles.drums} print:hidden`}>
        <h2 className={styles.panelH}>Drum loop</h2>

        {kitPlaying ? (
          <Button variant='secondary' size='xl' className='w-full' onClick={() => onKitPlayingChange(false)}>
            <Square className='w-5 h-5' fill='currentColor' />
            Stop
          </Button>
        ) : (
          <Button
            variant='primary'
            size='xl'
            className='w-full'
            onClick={() => onKitPlayingChange(true)}
            disabled={kit.layers.length === 0}
            title={kit.layers.length === 0 ? "Pick a kit below first" : undefined}
          >
            <Play className='w-5 h-5' fill='currentColor' />
            Start loop
          </Button>
        )}

        <div className={styles.dots} aria-hidden='true'>
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`${styles.dot} ${i === 0 ? styles.dotFirst : ""} ${kitPlaying && Math.floor(step / 4) === i ? styles.dotOn : ""}`}
            />
          ))}
        </div>

        <KitPresetSelect kit={kit} onChange={onKitChange} />

        <div className={styles.group}>
          <h3 className={styles.panelH}>Tempo</h3>
          <div className={styles.tempoRow}>
            <Button variant='secondary' size='lg' onClick={() => onBpmChange(bpm - 2)} aria-label='Slower' disabled={bpm <= MIN_BPM}>
              <Minus className='w-[18px] h-[18px]' />
            </Button>
            <div className={styles.bpm}>
              {bpm}
              <span className={styles.bpmUnit}>BPM</span>
            </div>
            <Button variant='secondary' size='lg' onClick={() => onBpmChange(bpm + 2)} aria-label='Faster' disabled={bpm >= MAX_BPM}>
              <Plus className='w-[18px] h-[18px]' />
            </Button>
          </div>
          <Button variant='secondary' size='xl' className='w-full' onClick={handleTap}>
            Tap tempo
          </Button>
          <label className={styles.sl}>
            <span className={styles.slRow}>
              <span>Swing</span>
              <span className={styles.slValue}>{Math.round((kit.drums.swing / MAX_SWING) * 100)}%</span>
            </span>
            <input
              className={styles.vol}
              type='range'
              min={0}
              max={100}
              value={Math.round((kit.drums.swing / MAX_SWING) * 100)}
              onChange={(e) => onKitChange({ ...kit, drums: { ...kit.drums, swing: (Number(e.target.value) / 100) * MAX_SWING } })}
            />
          </label>
        </div>

        <DrumControls
          kit={kit}
          onChange={onKitChange}
          bpm={bpm}
          playing={kitPlaying}
          songTitle={props.songTitle}
        />

        {/* ── Everything below here is the app's own, with no reference
            equivalent at all — kept reachable in the same panel rather than
            hunting for a slot the reference's layout doesn't have. The whole
            aside scrolls as one unit (see `.drums` in the CSS module), same
            as the reference — no separate scroll region nested inside it. ── */}
        <div>
          <ExtraSection title='Song'>
            <RowButton onClick={() => props.onFullscreenChange(!props.fullscreen)}>
              {props.fullscreen ? (
                <>
                  <Minimize2 className='w-4 h-4' /> Exit Fullscreen
                </>
              ) : (
                <>
                  <Maximize2 className='w-4 h-4' /> Fullscreen
                </>
              )}
            </RowButton>
          </ExtraSection>

          <ExtraSection title='Display'>
            <ColumnCountControl count={props.columnCount} onChange={props.onColumnCountChange} />
            <ColumnWidthControl width={props.columnWidthVw} onChange={props.onColumnWidthVwChange} />
            <TransposeControl steps={props.transposeSteps} onChange={props.onTransposeStepsChange} />
          </ExtraSection>

          <ExtraSection title='Share'>
            <RowButton
              onClick={props.onCopy}
              variant={props.copied ? "secondary" : "ghost"}
            >
              {props.copied ? <Check className='w-4 h-4' /> : <Copy className='w-4 h-4' />}
              {props.copied ? "Copied!" : "Copy Text"}
            </RowButton>
            <RowButton
              onClick={props.onShare}
              variant={props.shared ? "secondary" : "ghost"}
            >
              {props.shared ? <Check className='w-4 h-4' /> : <Link2 className='w-4 h-4' />}
              {props.shared ? "Link Copied!" : "Share"}
            </RowButton>
            <RowButton onClick={props.onPrint} title='Opens the print dialog: choose "Save as PDF" for a lead sheet with chord diagrams'>
              <Printer className='w-4 h-4' /> Export PDF / Print
            </RowButton>
          </ExtraSection>
        </div>
      </aside>
    </>
  );
}
