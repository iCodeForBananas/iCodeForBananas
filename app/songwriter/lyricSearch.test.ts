import { describe, expect, it } from "vitest";
import { lyricOf, searchLyrics, type SearchableSong } from "./lyricSearch";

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
