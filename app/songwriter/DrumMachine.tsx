"use client";

import { useEffect, useRef, useState } from "react";
import { sharedAudioContext } from "./audioContext";
import { DEFAULT_ACCENT, accentByName, playAccentStep, type AccentVariation } from "./accents";
import {
  STEPS_PER_BAR,
  GRID_LANES,
  CELL_HIT,
  CELL_SOFT,
  SOFT_GAIN,
  emptyGrid,
  effectiveGrid,
  type GridLane,
  type DrumGrid,
  type KickStyle,
  type DrumSettings
} from "./drumSettings";

// The settings, patterns and text form live in drumSettings.ts, so song pages
// can read and write a song's drums without loading the synthesis below.
// Re-exported here for the modules that already import them from this file.
export {
  DRUM_PATTERNS,
  PATTERN_GROUPS,
  STEPS_PER_BAR,
  GRID_LANES,
  LANE_LABELS,
  CELL_OFF,
  CELL_HIT,
  CELL_SOFT,
  SOFT_GAIN,
  CUSTOM_PATTERN,
  emptyGrid,
  normalizeGrid,
  gridFromPattern,
  gridsEqual,
  effectiveGrid,
  MAX_SWING,
  DEFAULT_DRUM_SETTINGS,
  laneLevel,
  normalizeDrumSettings,
  patternIndex,
  isDefaultDrumSettings,
  formatDrumSettings,
  parseDrumSettingsLine,
  stripDrumSettings,
  hasDrumSettingsLine
} from "./drumSettings";
export type { GridLane, DrumGrid, KickStyle, DrumSettings } from "./drumSettings";

// ── Synthesis ────────────────────────────────────────────────────────────────

/** Roland TR-808 kick for pop/indie: punchy sine with fast pitch drop, ~650ms decay */
function playKick808(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const osc = ctx.createOscillator();
  const g   = ctx.createGain();
  osc.type = "sine";

  // Fast pitch sweep — gives the Roland "thump" punch character
  // 100 Hz -> 55 Hz in 30ms (the attack punch), then settles at 30 Hz
  osc.frequency.setValueAtTime(100, when);
  osc.frequency.exponentialRampToValueAtTime(55, when + 0.03);
  osc.frequency.exponentialRampToValueAtTime(30, when + 0.35);

  // Instant attack, ~650ms decay — pop kick, not a sustained bass note
  g.gain.setValueAtTime(1.0, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.65);

  // Light waveshaper for body warmth without harshness
  const ws = ctx.createWaveShaper();
  const curve = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    // Spread over 255 gaps rather than 256, so the curve is symmetric about
    // zero and silence in is silence out. Half a step low, as dividing by 256
    // leaves it, a silent input reads back as a small negative number instead
    // — and since nothing ever disconnects the shaper, every kick would leave a
    // little more DC sitting in the mix for as long as the page was open.
    const x = (i * 2) / 255 - 1;
    curve[i] = Math.tanh(2 * x) / Math.tanh(2);
  }
  ws.curve = curve;
  ws.oversample = "2x";

  osc.connect(g);
  g.connect(ws);
  ws.connect(dst);
  osc.start(when);
  osc.stop(when + 0.7);
}

function playKick(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  // Warm sine body with pitch drop — indie folk thump
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(160, when);
  osc.frequency.exponentialRampToValueAtTime(42, when + 0.075);
  g.gain.setValueAtTime(0.9, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.45);
  osc.connect(g);
  g.connect(dst);
  osc.start(when);
  osc.stop(when + 0.46);

  // Short noise transient click for attack definition
  const len = Math.ceil(ctx.sampleRate * 0.015);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = (Math.random() * 2 - 1) * ((len - i) / len) ** 2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const cg = ctx.createGain();
  cg.gain.setValueAtTime(0.45, when);
  src.connect(cg);
  cg.connect(dst);
  src.start(when);
}

function playSnare(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  // Bandpass noise for the snare's body
  const len = Math.ceil(ctx.sampleRate * 0.22);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 1800;
  bp.Q.value = 0.7;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.55, when);
  ng.gain.exponentialRampToValueAtTime(0.001, when + 0.18);
  noiseSrc.connect(bp);
  bp.connect(ng);
  ng.connect(dst);
  noiseSrc.start(when);
  noiseSrc.stop(when + 0.22);

  // Tone body for snare crack
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.frequency.setValueAtTime(200, when);
  osc.frequency.exponentialRampToValueAtTime(70, when + 0.06);
  og.gain.setValueAtTime(0.28, when);
  og.gain.exponentialRampToValueAtTime(0.001, when + 0.08);
  osc.connect(og);
  og.connect(dst);
  osc.start(when);
  osc.stop(when + 0.09);
}

function playHihat(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const len = Math.ceil(ctx.sampleRate * 0.07);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 8000;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.22, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.05);
  src.connect(hp);
  hp.connect(g);
  g.connect(dst);
  src.start(when);
  src.stop(when + 0.07);
}

/** Hand clap — 3 layered noise bursts 9ms apart, bandpassed around 2400 Hz */
function playClap(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  for (let i = 0; i < 3; i++) {
    const t = when + i * 0.009;
    const len = Math.ceil(ctx.sampleRate * 0.06);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let j = 0; j < len; j++) d[j] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 900;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 2400;
    bp.Q.value = 0.9;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.48 - i * 0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055 - i * 0.006);
    src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(dst);
    src.start(t); src.stop(t + 0.07);
  }
}

/** Open hat: the closed hat's noise, let ring. */
function playOpenHat(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const len = Math.ceil(ctx.sampleRate * 0.35);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 6500;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.2, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.3);
  src.connect(hp);
  hp.connect(g);
  g.connect(dst);
  src.start(when);
  src.stop(when + 0.35);
}

/** Rim: a short square click with a flick of noise on top. */
function playRim(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const osc = ctx.createOscillator();
  const og = ctx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(1000, when);
  og.gain.setValueAtTime(0.2, when);
  og.gain.exponentialRampToValueAtTime(0.001, when + 0.03);
  osc.connect(og);
  og.connect(dst);
  osc.start(when);
  osc.stop(when + 0.04);

  const len = Math.ceil(ctx.sampleRate * 0.02);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const hp = ctx.createBiquadFilter();
  hp.type = "highpass";
  hp.frequency.value = 3000;
  const ng = ctx.createGain();
  ng.gain.setValueAtTime(0.25, when);
  ng.gain.exponentialRampToValueAtTime(0.001, when + 0.015);
  src.connect(hp);
  hp.connect(ng);
  ng.connect(dst);
  src.start(when);
  src.stop(when + 0.02);
}

/** Tom: a sine that falls a fifth-ish and rings out. */
function playTom(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(200, when);
  osc.frequency.exponentialRampToValueAtTime(110, when + 0.12);
  g.gain.setValueAtTime(0.7, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.3);
  osc.connect(g);
  g.connect(dst);
  osc.start(when);
  osc.stop(when + 0.32);
}

/** Shaker: a bright band of noise with a soft attack, quieter than a hat. */
function playShaker(ctx: BaseAudioContext, dst: AudioNode, when: number) {
  const len = Math.ceil(ctx.sampleRate * 0.06);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const bp = ctx.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = 6500;
  bp.Q.value = 1.5;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.16, when + 0.018);
  g.gain.exponentialRampToValueAtTime(0.001, when + 0.07);
  src.connect(bp);
  bp.connect(g);
  g.connect(dst);
  src.start(when);
  src.stop(when + 0.08);
}

// ── Track routing ─────────────────────────────────────────────────────────────

/** The tracks the kit layer plays. Clap has its own layer; see playDrumStep. */
const KIT_TRACKS = ["kick", "snare", "hihat", "ohat", "rim", "tom", "shaker"] as const;

/**
 * Every track's output, as two gain nodes each: one for a hit, one for a soft
 * hit, both at the track's own level. A voice plays into whichever matches its
 * cell, so neither the voices nor the step timing need to know about levels.
 */
export interface TrackBuses {
  hit: Record<GridLane, GainNode>;
  soft: Record<GridLane, GainNode>;
}

export function makeTrackBuses(
  ctx: BaseAudioContext,
  dst: AudioNode,
  levels: Partial<Record<GridLane, number>>,
): TrackBuses {
  const hit = {} as Record<GridLane, GainNode>;
  const soft = {} as Record<GridLane, GainNode>;
  for (const lane of GRID_LANES) {
    const level = levels[lane] ?? 1;
    hit[lane] = ctx.createGain();
    hit[lane].gain.value = level;
    hit[lane].connect(dst);
    soft[lane] = ctx.createGain();
    soft[lane].gain.value = level * SOFT_GAIN;
    soft[lane].connect(dst);
  }
  return { hit, soft };
}

export function setTrackLevels(buses: TrackBuses, levels: Partial<Record<GridLane, number>>): void {
  for (const lane of GRID_LANES) {
    const level = levels[lane] ?? 1;
    buses.hit[lane].gain.value = level;
    buses.soft[lane].gain.value = level * SOFT_GAIN;
  }
}

export interface PlayOptions {
  drums: boolean;
  claps: boolean;
  shimmer: boolean;
  kick: KickStyle;
  accent: AccentVariation;
  swing: number;
}

/**
 * One sixteenth of the loop, written onto the graph. The live scheduler and
 * the offline render both call this, so what plays and what gets rendered to
 * a file cannot disagree about a voice, a level or where the swing falls.
 */
export function playDrumStep(
  ctx: BaseAudioContext,
  buses: TrackBuses,
  dst: AudioNode,
  grid: DrumGrid,
  step: number,
  when: number,
  stepDur: number,
  opts: PlayOptions,
): void {
  // Swing pushes the off-beat sixteenths late, the way the Groove control reads.
  const t = when + (opts.swing && step % 4 === 2 ? stepDur * opts.swing : 0);

  if (opts.drums) {
    for (const lane of KIT_TRACKS) {
      const cell = grid[lane][step];
      if (!cell) continue;
      const out = cell === CELL_SOFT ? buses.soft[lane] : buses.hit[lane];
      if (lane === "kick") {
        if (opts.kick === "808") playKick808(ctx, out, t);
        else playKick(ctx, out, t);
      } else if (lane === "snare") playSnare(ctx, out, t);
      else if (lane === "hihat") playHihat(ctx, out, t);
      else if (lane === "ohat") playOpenHat(ctx, out, t);
      else if (lane === "rim") playRim(ctx, out, t);
      else if (lane === "tom") playTom(ctx, out, t);
      else playShaker(ctx, out, t);
    }
  }
  if (opts.claps && grid.clap[step]) {
    const out = grid.clap[step] === CELL_SOFT ? buses.soft.clap : buses.hit.clap;
    playClap(ctx, out, t);
  }
  // Shimmer plays whatever accent part the song picked, on that part's own
  // rhythm — a tambourine on the backbeat isn't a shaker turned down.
  if (opts.shimmer) playAccentStep(ctx, dst, when, opts.accent, step, stepDur);
}

// ── Rendering ─────────────────────────────────────────────────────────────────

/**
 * One array per channel, as a 16-bit PCM WAV Blob.
 *
 * Channels rather than an AudioBuffer because a render is mixed down in pieces
 * and the pieces are added up here rather than in the audio graph; see
 * ./kitRender.
 */
export function encodeWav(channels: Float32Array[], sr: number): Blob {
  const numCh  = channels.length;
  const len    = channels[0].length;
  const bitsPS = 16;
  const bytesPS = bitsPS / 8;
  const dataLen = len * numCh * bytesPS;
  const ab = new ArrayBuffer(44 + dataLen);
  const view = new DataView(ab);

  const str = (offset: number, s: string) => { for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i)); };
  str(0,  "RIFF");
  view.setUint32(4,  36 + dataLen, true);
  str(8,  "WAVE");
  str(12, "fmt ");
  view.setUint32(16, 16, true);          // subchunk1 size
  view.setUint16(20, 1,  true);          // PCM
  view.setUint16(22, numCh, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * numCh * bytesPS, true);
  view.setUint16(32, numCh * bytesPS, true);
  view.setUint16(34, bitsPS, true);
  str(36, "data");
  view.setUint32(40, dataLen, true);

  let offset = 44;
  for (let i = 0; i < len; i++) {
    for (let ch = 0; ch < numCh; ch++) {
      const s = Math.max(-1, Math.min(1, channels[ch][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([ab], { type: "audio/wav" });
}

/**
 * How long a hit can still be sounding after the step it landed on.
 *
 * The kit is quick about it: the 808 kick is the slowest at 0.7s, and a bell
 * tree is done inside 1.5. The percussion layer is not, because
 * some of its parts are built on the bar rather than on the step — the riser
 * sweeps across a whole one — so how long a step can ring for depends on the
 * tempo it was played at.
 */
export function drumTail(bpm: number): number {
  return Math.max(1.5, STEPS_PER_BAR * (15 / bpm));
}

/**
 * A stretch of the loop, and where it sits on the graph being written.
 *
 * Hits from `from` up to but not including `to` are written, each one at its own
 * place in the loop less `origin` — so a span rendered on its own can be
 * dropped back into the right part of a longer timeline afterwards.
 */
export interface DrumSpan {
  origin: number;
  from: number;
  to: number;
}

/**
 * Every drum voice the kit plays over a stretch of the loop, written onto a
 * graph that isn't running yet.
 *
 * The live scheduler can't do this job. It works a bar ahead of a clock that is
 * already moving and has no notion of a length, which is exactly right for
 * playing along to and no use at all for rendering a file. This is the same
 * beat with the length known up front.
 *
 * It is a span rather than a whole render because a hit leaves its nodes in the
 * graph once it has sounded, and a graph carrying every hit of a minute-long
 * beat spends the rest of the render mixing silence — which is why a render
 * asks for a few seconds at a time; see ./kitRender.
 *
 * `dst` is the kit's own bus, so the caller sets the level; what arrives here is
 * only which voices play and when.
 */
export function scheduleDrums(
  ctx: BaseAudioContext,
  dst: AudioNode,
  settings: DrumSettings,
  layers: { drums: boolean; claps: boolean; shimmer: boolean },
  bpm: number,
  span: DrumSpan,
): void {
  const grid = effectiveGrid(settings);
  const stepDur = 15 / bpm; // seconds per 16th note
  const buses = makeTrackBuses(ctx, dst, settings.levels);
  const opts: PlayOptions = {
    // Claps and percussion are layers of their own, and either can carry a
    // render with the kit switched off — the same as during playback.
    drums: layers.drums,
    claps: layers.claps,
    shimmer: layers.shimmer,
    kick: settings.kick,
    accent: accentByName(settings.shimmer),
    swing: settings.swing,
  };
  // Which sixteenths of the loop fall in the span. Counted from the top of the
  // loop rather than from the span, so every span agrees about where the beat
  // is and one of them can't drift off the others.
  const first = Math.max(0, Math.ceil(span.from / stepDur));
  const last = Math.ceil(span.to / stepDur);

  for (let i = first; i < last; i++) {
    playDrumStep(ctx, buses, dst, grid, i % STEPS_PER_BAR, i * stepDur - span.origin, stepDur, opts);
  }
}

// ── Scheduler hook ────────────────────────────────────────────────────────────

const LOOKAHEAD = 0.12;  // seconds ahead to schedule
const TICK_MS   = 22;    // scheduler polling interval

/**
 * `drumsEnabled` is what the kit itself does while the loop runs: turn it off
 * and the claps or the shimmer can carry a section on their own, which is how
 * a cue plays a claps-only chorus.
 */
export function useDrumScheduler(
  bpm: number,
  grid: DrumGrid,
  running: boolean,
  volume: number,
  kickStyle: KickStyle,
  clapsEnabled: boolean,
  shimmerEnabled: boolean,
  drumsEnabled = true,
  /** Which accent part the shimmer layer plays; see ACCENT_VARIATIONS. */
  shimmerVariation: string = DEFAULT_ACCENT,
  levels: Partial<Record<GridLane, number>> = {},
  swing = 0,
): number {
  const ctxRef            = useRef<AudioContext | null>(null);
  const masterRef         = useRef<GainNode | null>(null);
  const busesRef          = useRef<TrackBuses | null>(null);
  const nextTimeRef       = useRef(0);
  const stepRef           = useRef(0);
  const timerRef          = useRef<ReturnType<typeof setInterval> | null>(null);
  const gridRef           = useRef(grid);
  const bpmRef            = useRef(bpm);
  const volumeRef         = useRef(volume);
  const kickStyleRef      = useRef(kickStyle);
  const clapsEnabledRef   = useRef(clapsEnabled);
  const shimmerEnabledRef = useRef(shimmerEnabled);
  const drumsEnabledRef   = useRef(drumsEnabled);
  const accentRef         = useRef(accentByName(shimmerVariation));
  const swingRef          = useRef(swing);
  const levelsRef         = useRef(levels);
  const [activeStep, setActiveStep] = useState(-1);

  // Keep refs in sync so the scheduler loop picks up changes without restart
  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { kickStyleRef.current = kickStyle; }, [kickStyle]);
  useEffect(() => { clapsEnabledRef.current = clapsEnabled; }, [clapsEnabled]);
  useEffect(() => { shimmerEnabledRef.current = shimmerEnabled; }, [shimmerEnabled]);
  useEffect(() => { drumsEnabledRef.current = drumsEnabled; }, [drumsEnabled]);
  useEffect(() => { accentRef.current = accentByName(shimmerVariation); }, [shimmerVariation]);
  useEffect(() => { swingRef.current = swing; }, [swing]);
  useEffect(() => {
    levelsRef.current = levels;
    if (busesRef.current) setTrackLevels(busesRef.current, levels);
  }, [levels]);
  useEffect(() => {
    volumeRef.current = volume;
    if (masterRef.current) masterRef.current.gain.value = volume;
  }, [volume]);

  useEffect(() => {
    if (!running) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      stepRef.current = 0;
      setActiveStep(-1);
      return;
    }

    // The page's one context, already unlocked by whatever tap got us here
    // (see audioContext.ts). Our own master and buses go on it on first play.
    const ctx = sharedAudioContext();
    if (ctxRef.current !== ctx) {
      masterRef.current?.disconnect();
      ctxRef.current = ctx;
      masterRef.current = ctx.createGain();
      masterRef.current.gain.value = volumeRef.current;
      masterRef.current.connect(ctx.destination);
      busesRef.current = null;
    }

    const dst = masterRef.current!;
    if (!busesRef.current) busesRef.current = makeTrackBuses(ctx, dst, levelsRef.current);

    // Start slightly in the future so first note isn't clipped
    nextTimeRef.current = ctx.currentTime + 0.05;
    stepRef.current = 0;

    const tick = () => {
      const stepDur = 15 / bpmRef.current; // 60 / (bpm * 4) seconds per 16th note
      const grid    = gridRef.current;

      while (nextTimeRef.current < ctx.currentTime + LOOKAHEAD) {
        const step = stepRef.current;
        const when = nextTimeRef.current;

        playDrumStep(ctx, busesRef.current!, dst, grid, step, when, stepDur, {
          drums: drumsEnabledRef.current,
          claps: clapsEnabledRef.current,
          shimmer: shimmerEnabledRef.current,
          kick: kickStyleRef.current,
          accent: accentRef.current,
          swing: swingRef.current,
        });

        // Update visual indicator at the right moment
        const delayMs = Math.max(0, (when - ctx.currentTime) * 1000);
        setTimeout(() => setActiveStep(step), delayMs);

        stepRef.current = (step + 1) % 16;
        nextTimeRef.current += stepDur;
      }
    };

    tick();
    timerRef.current = setInterval(tick, TICK_MS);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [running]);

  // The context is shared, so unplug from it rather than closing it.
  useEffect(() => {
    return () => {
      masterRef.current?.disconnect();
      ctxRef.current = null;
    };
  }, []);

  return activeStep;
}

/** One hit of a single track, for the drum editor's audition button. */
export function auditionTrack(lane: GridLane, settings: DrumSettings): void {
  const ctx = sharedAudioContext();
  const master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  const grid = emptyGrid();
  grid[lane][0] = CELL_HIT;
  playDrumStep(ctx, makeTrackBuses(ctx, master, settings.levels), master, grid, 0, ctx.currentTime + 0.02, 0.125, {
    drums: lane !== "clap",
    claps: lane === "clap",
    shimmer: false,
    kick: settings.kick,
    accent: accentByName(settings.shimmer),
    swing: 0,
  });
  setTimeout(() => master.disconnect(), 1500);
}
