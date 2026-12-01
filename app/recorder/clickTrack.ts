/**
 * The Recorder's click: a short tick on every beat, a higher one on the first
 * of each bar. It goes to the output only (headphones); the inputs are what
 * get recorded, so it is on the take only if a microphone hears it.
 */

export interface Beat {
  /** Counted from 0 at the start. */
  index: number;
  /** Seconds, on the same clock as `start`. */
  time: number;
  /** First beat of a bar. */
  accent: boolean;
}

/** The beats that fall in [from, to), for a click that began at `start`. */
export function beatsBetween(start: number, bpm: number, from: number, to: number, beatsPerBar = 4): Beat[] {
  const interval = 60 / bpm;
  const first = Math.max(0, Math.ceil((from - start) / interval - 1e-9));
  const out: Beat[] = [];
  for (let index = first; start + index * interval < to; index++) {
    out.push({ index, time: start + index * interval, accent: index % beatsPerBar === 0 });
  }
  return out;
}

let shared: AudioContext | null = null;

const LOOKAHEAD = 0.12;
const TICK_MS = 25;

/**
 * Start clicking now. `bpm` and `volume` are read each time beats are
 * scheduled, so both can change while it runs; a tempo change restarts the
 * count from the next beat rather than jumping mid-bar. Returns stop.
 */
export function startClick(bpm: () => number, volume: () => number, onBeat?: (beat: Beat) => void): () => void {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  const out = ctx.createGain();
  out.connect(ctx.destination);

  let start = ctx.currentTime + 0.06;
  let tempo = bpm();
  let scheduledTo = start;
  const timers: number[] = [];

  const schedule = () => {
    const now = bpm();
    if (now !== tempo) {
      // Keep the beat that is about to land, then carry on at the new tempo.
      tempo = now;
      start = scheduledTo;
    }
    const until = ctx.currentTime + LOOKAHEAD;
    for (const beat of beatsBetween(start, tempo, scheduledTo, until)) {
      const osc = ctx.createOscillator();
      osc.frequency.value = beat.accent ? 1600 : 1000;
      const env = ctx.createGain();
      const level = Math.max(0, Math.min(1, volume()));
      env.gain.setValueAtTime(level, beat.time);
      env.gain.exponentialRampToValueAtTime(0.0001, beat.time + 0.045);
      osc.connect(env).connect(out);
      osc.start(beat.time);
      osc.stop(beat.time + 0.05);
      if (onBeat) timers.push(window.setTimeout(() => onBeat(beat), Math.max(0, (beat.time - ctx.currentTime) * 1000)));
    }
    scheduledTo = Math.max(scheduledTo, until);
  };

  schedule();
  const id = window.setInterval(schedule, TICK_MS);
  return () => {
    window.clearInterval(id);
    timers.forEach((t) => window.clearTimeout(t));
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.01);
    window.setTimeout(() => out.disconnect(), 200);
  };
}
