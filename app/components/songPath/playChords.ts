import { chordMidi, type PathChord } from "@/app/lib/songPath";

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

let shared: AudioContext | null = null;

/**
 * Strum each chord once, in order, as a soft plucked sound. Returns a stop
 * function; onEnd fires when the last chord has rung out or on stop.
 */
export function playChords(chords: PathChord[], secondsPerChord: number, onStep: (i: number) => void, onEnd: () => void): () => void {
  shared ??= new AudioContext();
  const ctx = shared;
  void ctx.resume();
  const out = ctx.createGain();
  out.gain.value = 0.22;
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2400;
  tone.connect(out).connect(ctx.destination);

  const start = ctx.currentTime + 0.05;
  chords.forEach((c, i) => {
    const t0 = start + i * secondsPerChord;
    chordMidi(c.note, c.quality).forEach((m, j) => {
      const t = t0 + j * 0.028; // a downstroke, low string first
      const osc = ctx.createOscillator();
      osc.type = j === 0 ? "sine" : "triangle";
      osc.frequency.value = hz(m);
      const env = ctx.createGain();
      env.gain.setValueAtTime(0, t);
      env.gain.linearRampToValueAtTime(j === 0 ? 0.9 : 0.5, t + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, t + secondsPerChord * 1.4);
      osc.connect(env).connect(tone);
      osc.start(t);
      osc.stop(t + secondsPerChord * 1.5);
    });
  });

  const timers = chords.map((_, i) =>
    window.setTimeout(() => onStep(i), (start - ctx.currentTime + i * secondsPerChord) * 1000)
  );
  const total = (start - ctx.currentTime + chords.length * secondsPerChord + 0.3) * 1000;
  let ended = false;
  const finish = () => {
    if (ended) return;
    ended = true;
    timers.forEach((t) => window.clearTimeout(t));
    window.clearTimeout(endTimer);
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    window.setTimeout(() => out.disconnect(), 300);
    onEnd();
  };
  const endTimer = window.setTimeout(finish, total);
  return finish;
}
