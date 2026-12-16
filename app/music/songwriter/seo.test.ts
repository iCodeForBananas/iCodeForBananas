import { describe, expect, it } from "vitest";
import {
  clip,
  isIndexable,
  isSongId,
  jsonLdString,
  songChordNames,
  songDescription,
  songHeadline,
  songJsonLd,
  songLyricLines,
  type SeoSong,
} from "./seo";

const song: SeoSong = {
  id: "0b6f1c1e-8a7d-4c1e-9f0a-1234567890ab",
  title: "River Song",
  artist: "Jane Doe",
  key: "G",
  tempo: 96,
  visibility: "public",
  sections: [
    { label: "Verse 1", content: "{comment: soft}\n[G]Down by the [C]river\n\n[D]Where the water runs [G]cold" },
    { label: "Chorus", content: "[Chorus]\n[Em]Sing it [C]out\n[Em]Sing it [C]out" },
  ],
  updated_at: "2026-12-01T00:00:00Z",
};

describe("song SEO", () => {
  it("indexes only public songs", () => {
    expect(isIndexable(song)).toBe(true);
    expect(isIndexable({ visibility: "unlisted" })).toBe(false);
    expect(isIndexable({ visibility: "private" })).toBe(false);
    expect(isIndexable(null)).toBe(false);
  });

  it("recognises song ids", () => {
    expect(isSongId(song.id)).toBe(true);
    expect(isSongId("not-a-song")).toBe(false);
  });

  it("reads the sung lines without chords, directives, headers or repeats", () => {
    expect(songLyricLines(song)).toEqual(["Down by the river", "Where the water runs cold", "Sing it out"]);
  });

  it("lists chords once, in order, skipping section headers", () => {
    expect(songChordNames(song)).toEqual(["G", "C", "D", "Em"]);
  });

  it("writes a headline and a description under 160 characters", () => {
    expect(songHeadline(song)).toBe("River Song Chords & Lyrics by Jane Doe");
    expect(songHeadline({ id: "x", title: " " })).toBe("Untitled Chords & Lyrics");
    const d = songDescription(song);
    expect(d.startsWith('Chords and lyrics for "River Song" by Jane Doe, key of G, 96 BPM. Down by the river')).toBe(true);
    expect(d.length).toBeLessThanOrEqual(160);
  });

  it("clips at a word boundary", () => {
    expect(clip("one two three four", 16)).toBe("one two three…");
    expect(clip("short", 12)).toBe("short");
  });

  it("describes the song as a MusicComposition", () => {
    const ld = songJsonLd(song);
    expect(ld["@type"]).toBe("MusicComposition");
    expect(ld.musicalKey).toBe("G");
    expect(ld.composer).toEqual({ "@type": "Person", name: "Jane Doe" });
    expect(ld.url).toBe(`https://www.icodeforbananas.com/music/songwriter/share/${song.id}`);
  });

  it("can't close its script tag early", () => {
    expect(jsonLdString({ t: "</script><b>" })).not.toContain("</script>");
  });
});
