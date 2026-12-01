/**
 * Sound a chord shape as a downstroke: each string that rings, low to high, a
 * few milliseconds apart, at the pitch the tuning and fret give it.
 */

/** The MIDI note each ringing string plays, low string first; muted strings drop out. */
export function shapeMidi(frets: number[], tuningMidi: number[]): number[] {
  return frets.flatMap((fret, i) => (fret < 0 || tuningMidi[i] === undefined ? [] : [tuningMidi[i] + fret]));
}

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let shared: AudioContext | null = null;
let last: GainNode | null = null;

/** Strum once. A new strum cuts the last one short, the way a hand would. */
export function strum(midi: number[], gap = 0.03): void {
  if (midi.length === 0 || typeof window === "undefined") return;
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  if (last) {
    last.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
    const old = last;
    window.setTimeout(() => old.disconnect(), 200);
  }
  const out = ctx.createGain();
  out.gain.value = 0.2;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2800;
  tone.connect(out).connect(ctx.destination);
  last = out;

  const t0 = ctx.currentTime + 0.02;
  midi.forEach((m, i) => {
    const t = t0 + i * gap;
    const osc = ctx.createOscillator();
    osc.type = "triangle";
    osc.frequency.value = hz(m);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.6, t + 0.008);
    env.gain.exponentialRampToValueAtTime(0.001, t + 2.2);
    osc.connect(env).connect(tone);
    osc.start(t);
    osc.stop(t + 2.3);
  });
}
