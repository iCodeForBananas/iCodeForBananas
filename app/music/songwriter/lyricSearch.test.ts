import { describe, expect, it } from "vitest";
import { duplicateLyrics, lyricOf, searchLyrics, type SearchableSong } from "./lyricSearch";

const songs: SearchableSong[] = [
  {
    id: "a",
    title: "Wildfire Road",
    sections: [
      { label: "Verse", content: "[G]Headlights on the [D]county line\n[Em]Radio's playing [C]one more time" },
      { label: "Chorus", content: "[G]Wildfire [D]road, take me [Em]home\nTake me home tonight" },
    ],
  },
  {
    id: "b",
    title: "Back Porch",
    sections: [{ label: "Verse", content: "Don’t take me home\nSitting on the county line" }],
  },
  { id: "c", title: "Current", sections: [{ label: "Verse", content: "take me home" }] },
];

describe("lyricOf", () => {
  it("drops chords and closes up the gaps", () => {
    expect(lyricOf("[G]Wildfire [D]road,  take me [Em]home")).toBe("Wildfire road, take me home");
  });
});

describe("searchLyrics", () => {
  it("finds a phrase across chords, ignoring case", () => {
    const [first] = searchLyrics(songs, "ROAD, TAKE ME");
    expect(first.id).toBe("a");
    expect(first.matches[0]).toEqual({ line: "Wildfire road, take me home", start: 9, end: 22, section: "Chorus" });
  });

  it("leaves out the song being edited", () => {
    expect(searchLyrics(songs, "take me home", { excludeId: "c" }).map((s) => s.id)).toEqual(["a", "b"]);
  });

  it("puts the song with the most matching lines first", () => {
    const res = searchLyrics(songs, "take me home", { excludeId: "c" });
    expect(res[0]).toMatchObject({ id: "a", total: 2 });
    expect(res[1]).toMatchObject({ id: "b", total: 1 });
  });

  it("matches straight and curly apostrophes alike", () => {
    expect(searchLyrics(songs, "don't take").map((s) => s.id)).toEqual(["b"]);
  });

  it("ignores section headers and queries under two characters", () => {
    expect(searchLyrics([{ id: "x", title: "X", sections: [{ content: "[Chorus]\nla" }] }], "chorus")).toEqual([]);
    expect(searchLyrics(songs, "a")).toEqual([]);
  });

  it("keeps the first few lines per song and counts the rest", () => {
    const many = { id: "m", title: "M", sections: [{ content: "love\nlove\nlove\nlove" }] };
    const [res] = searchLyrics([many], "love", { perSong: 2 });
    expect(res.matches).toHaveLength(2);
    expect(res.total).toBe(4);
  });
});

describe("duplicateLyrics", () => {
  const text = "[Verse]\nG   D   Em\n[G]Take me [D]home tonight!\nA brand new line\nOh oh\n\n[Chorus]\ntake me home tonight\nSitting on the county line";

  it("finds whole lines other songs already have, ignoring chords, case and punctuation", () => {
    const found = duplicateLyrics(text, songs, { excludeId: "c" });
    expect(found.map((d) => d.line)).toEqual(["Take me home tonight!", "Sitting on the county line"]);
    expect(found[0].songs).toEqual([{ id: "a", title: "Wildfire Road", section: "Chorus" }]);
    expect(found[1].songs.map((s) => s.id)).toEqual(["b"]);
  });

  it("leaves out the song itself, short lines and lines that only share a phrase", () => {
    expect(duplicateLyrics("take me home", songs, { excludeId: "c" })).toEqual([]);
    expect(duplicateLyrics("take me home", songs).map((d) => d.songs[0].id)).toEqual(["c"]);
    expect(duplicateLyrics("on the county line", songs)).toEqual([]);
    expect(duplicateLyrics("", songs)).toEqual([]);
  });
});
