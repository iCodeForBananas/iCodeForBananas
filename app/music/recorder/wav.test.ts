import { describe, expect, it } from "vitest";
import { concatChunks, encodeWav, formatDuration, meterPosition, safeFileName, toDbfs } from "./wav";

function ascii(view: DataView, offset: number, length: number): string {
  let s = "";
  for (let i = 0; i < length; i++) s += String.fromCharCode(view.getUint8(offset + i));
  return s;
}

function int24(view: DataView, offset: number): number {
  const v = view.getUint8(offset) | (view.getUint8(offset + 1) << 8) | (view.getUint8(offset + 2) << 16);
  return v & 0x800000 ? v - 0x1000000 : v;
}

describe("encodeWav", () => {
  it("writes a 16-bit stereo PCM header and interleaves left then right", () => {
    const left = new Float32Array([0, 1, -1]);
    const right = new Float32Array([0.5, -0.5, 0]);
    const view = new DataView(encodeWav([left, right], 48000, 16));

    expect(ascii(view, 0, 4)).toBe("RIFF");
    expect(view.getUint32(4, true)).toBe(view.byteLength - 8);
    expect(ascii(view, 8, 4)).toBe("WAVE");
    expect(ascii(view, 12, 4)).toBe("fmt ");
    expect(view.getUint16(20, true)).toBe(1); // PCM
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint32(28, true)).toBe(48000 * 4);
    expect(view.getUint16(32, true)).toBe(4);
    expect(view.getUint16(34, true)).toBe(16);
    expect(ascii(view, 36, 4)).toBe("data");
    expect(view.getUint32(40, true)).toBe(3 * 4);
    expect(view.byteLength).toBe(44 + 12);

    const samples = [0, 1, 2, 3, 4, 5].map((i) => view.getInt16(44 + i * 2, true));
    expect(samples).toEqual([0, Math.round(0.5 * 32767), 32767, -16384, -32768, 0]);
  });

  it("packs 24-bit samples into three little-endian bytes", () => {
    const view = new DataView(encodeWav([new Float32Array([1, -1, 0.25])], 44100, 24));
    expect(view.getUint16(32, true)).toBe(3);
    expect(view.getUint16(34, true)).toBe(24);
    expect(view.getUint32(40, true)).toBe(9);
    expect(int24(view, 44)).toBe(0x7fffff);
    expect(int24(view, 47)).toBe(-0x800000);
    expect(int24(view, 50)).toBe(Math.round(0.25 * 0x7fffff));
  });

  it("writes 32-bit float with a fact chunk and keeps values exact", () => {
    const view = new DataView(encodeWav([new Float32Array([0.123, -2])], 48000, 32));
    expect(view.getUint16(20, true)).toBe(3); // IEEE float
    expect(ascii(view, 36, 4)).toBe("fact");
    expect(view.getUint32(44, true)).toBe(2);
    expect(ascii(view, 48, 4)).toBe("data");
    expect(view.getFloat32(56, true)).toBeCloseTo(0.123, 6);
    // Float keeps overs rather than clipping them.
    expect(view.getFloat32(60, true)).toBe(-2);
  });

  it("clips overs in integer formats", () => {
    const view = new DataView(encodeWav([new Float32Array([3, -3])], 48000, 16));
    expect(view.getInt16(44, true)).toBe(32767);
    expect(view.getInt16(46, true)).toBe(-32768);
  });

  it("rejects channels of different lengths", () => {
    expect(() => encodeWav([new Float32Array(2), new Float32Array(3)], 48000, 16)).toThrow();
  });
});

describe("concatChunks", () => {
  it("joins blocks in order", () => {
    expect(Array.from(concatChunks([new Float32Array([1, 2]), new Float32Array([3])]))).toEqual([1, 2, 3]);
  });
});

describe("meters", () => {
  it("reads full scale as 0 dBFS and silence as the floor", () => {
    expect(toDbfs(1)).toBe(0);
    expect(toDbfs(0)).toBe(-60);
    expect(toDbfs(0.5)).toBeCloseTo(-6.02, 2);
    expect(meterPosition(1)).toBe(1);
    expect(meterPosition(0)).toBe(0);
  });
});

describe("formatDuration", () => {
  it("formats minutes and hours", () => {
    expect(formatDuration(0)).toBe("0:00");
    expect(formatDuration(65.9)).toBe("1:05");
    expect(formatDuration(3725)).toBe("1:02:05");
  });
});

describe("safeFileName", () => {
  it("replaces characters Windows won't allow", () => {
    expect(safeFileName('Take 1: "verse"/chorus?')).toBe("Take 1- -verse--chorus-");
    expect(safeFileName("  ...  ")).toBe("take");
    expect(safeFileName("demo. ")).toBe("demo");
  });
});
