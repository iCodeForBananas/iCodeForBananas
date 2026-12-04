import { encodeWav, type BitDepth } from "./wav";
import { presetFor, tracksFor, type FxSettings } from "./effects";
import type { Take } from "./takesStore";
import { buildMix, defaultFx, prepareEffects, tailSeconds, withPreset } from "@/desktop/recorder/renderer/effects.js";

/**
 * The browser half of effects.ts: decoding a take, splitting it into one
 * mono buffer per input, and running those through the desktop app's mix
 * builder, live or offline.
 */

async function monoTracks(ctx: BaseAudioContext, take: Take) {
  const decoded = await Promise.all(take.files.map(async (f) => ctx.decodeAudioData(await f.blob.arrayBuffer())));
  const tracks = tracksFor(take.files.map((f, i) => ({ label: f.label, channels: decoded[i].numberOfChannels })));
  const buffers = tracks.map((t) => {
    const src = decoded[t.file];
    const mono = ctx.createBuffer(1, src.length, src.sampleRate);
    mono.copyToChannel(src.getChannelData(t.channel), 0);
    return mono;
  });
  return { tracks, buffers };
}

function fxListFor(tracks: { input: 1 | 2 }[], fx: FxSettings) {
  return tracks.map((t) => {
    const key = presetFor(t.input, fx);
    return key ? withPreset(defaultFx(0), key) : defaultFx(0);
  });
}

export interface Playback {
  stop: () => void;
  /** Resolves when the take and its tail have finished, or it was stopped. */
  ended: Promise<void>;
}

/** Plays a take through each input's preset. */
export async function playWithEffects(take: Take, fx: FxSettings): Promise<Playback> {
  const ctx = new AudioContext();
  await prepareEffects(ctx);
  const { tracks, buffers } = await monoTracks(ctx, take);
  const fxList = fxListFor(tracks, fx);
  const { sources } = buildMix(ctx, buffers, fxList, ctx.destination);
  const at = ctx.currentTime + 0.05;
  sources.forEach((s: AudioBufferSourceNode) => s.start(at));
  const duration = Math.max(0, ...buffers.map((b) => b.duration)) + tailSeconds(fxList);
  let done = () => {};
  const ended = new Promise<void>((resolve) => (done = resolve));
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    window.clearTimeout(timer);
    void ctx.close();
    done();
  };
  const timer = window.setTimeout(stop, duration * 1000 + 150);
  return { stop, ended };
}

/** Renders a take through each input's preset to a stereo WAV, reverb and echo tails included. */
export async function renderWithEffects(take: Take, fx: FxSettings): Promise<Blob> {
  // Sketches from the home page carry no sample rate; 48 kHz suits them.
  const rate = take.sampleRate || 48000;
  const decoder = new OfflineAudioContext(1, 1, rate);
  const { tracks, buffers } = await monoTracks(decoder, take);
  const fxList = fxListFor(tracks, fx);
  const length = Math.max(1, Math.ceil((Math.max(0, ...buffers.map((b) => b.duration)) + tailSeconds(fxList)) * rate));
  const ctx = new OfflineAudioContext(2, length, rate);
  await prepareEffects(ctx);
  const { sources } = buildMix(ctx, buffers, fxList, ctx.destination);
  sources.forEach((s: AudioBufferSourceNode) => s.start(0));
  const out = await ctx.startRendering();
  const bitDepth: BitDepth = take.bitDepth === 16 || take.bitDepth === 32 ? take.bitDepth : 24;
  return new Blob([encodeWav([out.getChannelData(0), out.getChannelData(1)], rate, bitDepth)], { type: "audio/wav" });
}
