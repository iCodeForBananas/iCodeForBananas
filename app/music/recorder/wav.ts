/**
 * Turning captured audio into WAV files, and the arithmetic the meters need.
 *
 * Everything here is a function of its arguments, so it's covered by
 * wav.test.ts; the browser half (devices, the worklet) lives in
 * RecorderContent.tsx.
 */

export type BitDepth = 16 | 24 | 32;

export const BIT_DEPTHS: { value: BitDepth; label: string }[] = [
  { value: 16, label: "16-bit" },
  { value: 24, label: "24-bit" },
  { value: 32, label: "32-bit float" },
];

/** Join the blocks the worklet sent into one buffer per channel. */
export function concatChunks(chunks: Float32Array[]): Float32Array {
  let length = 0;
  for (const c of chunks) length += c.length;
  const out = new Float32Array(length);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

/**
 * A complete RIFF/WAVE file: PCM for 16 and 24 bit, IEEE float for 32.
 * Channels are interleaved in the order given (first is left). All channels
 * must be the same length.
 */
export function encodeWav(channels: Float32Array[], sampleRate: number, bitDepth: BitDepth): ArrayBuffer {
  if (channels.length === 0) throw new Error("encodeWav needs at least one channel");
  const frames = channels[0].length;
  for (const c of channels) {
    if (c.length !== frames) throw new Error("encodeWav channels must be the same length");
  }

  const numChannels = channels.length;
  const bytesPerSample = bitDepth / 8;
  const blockAlign = numChannels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const isFloat = bitDepth === 32;
  // Float WAVs carry a fact chunk; PCM ones don't need it.
  const factSize = isFloat ? 12 : 0;
  const headerSize = 12 + 24 + factSize + 8;

  const buffer = new ArrayBuffer(headerSize + dataSize);
  const view = new DataView(buffer);
  let p = 0;
  const str = (s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(p++, s.charCodeAt(i));
  };
  const u32 = (n: number) => {
    view.setUint32(p, n, true);
    p += 4;
  };
  const u16 = (n: number) => {
    view.setUint16(p, n, true);
    p += 2;
  };

  str("RIFF");
  u32(buffer.byteLength - 8);
  str("WAVE");

  str("fmt ");
  u32(16);
  u16(isFloat ? 3 : 1);
  u16(numChannels);
  u32(sampleRate);
  u32(sampleRate * blockAlign);
  u16(blockAlign);
  u16(bitDepth);

  if (isFloat) {
    str("fact");
    u32(4);
    u32(frames);
  }

  str("data");
  u32(dataSize);

  for (let i = 0; i < frames; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const s = channels[ch][i];
      if (isFloat) {
        view.setFloat32(p, s, true);
      } else if (bitDepth === 16) {
        view.setInt16(p, toInt(s, 0x7fff), true);
      } else {
        const v = toInt(s, 0x7fffff);
        view.setUint8(p, v & 0xff);
        view.setUint8(p + 1, (v >> 8) & 0xff);
        view.setUint8(p + 2, (v >> 16) & 0xff);
      }
      p += bytesPerSample;
    }
  }

  return buffer;
}

/** Clamp to [-1, 1] and scale to a signed integer of the given full scale. */
function toInt(sample: number, max: number): number {
  const s = Number.isNaN(sample) ? 0 : Math.max(-1, Math.min(1, sample));
  return Math.round(s < 0 ? s * (max + 1) : s * max);
}

/** Linear peak (0..1+) to dBFS, floored so silence doesn't read -Infinity. */
export function toDbfs(peak: number, floor = -60): number {
  if (peak <= 0) return floor;
  return Math.max(floor, 20 * Math.log10(peak));
}

/** Where a level sits on a meter that runs from `floor` dBFS up to 0, as 0..1. */
export function meterPosition(peak: number, floor = -60): number {
  return 1 - toDbfs(peak, floor) / floor;
}

/** m:ss, or h:mm:ss past an hour. */
export function formatDuration(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** A take name made safe to use as a file name on Windows and macOS. */
export function safeFileName(name: string): string {
  const cleaned = name
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[. ]+$/, "");
  return cleaned || "take";
}
