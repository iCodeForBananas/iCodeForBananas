import { describe, expect, it } from "vitest";
import { chordSpanAt, chordSpans, dropOffset, moveChord } from "./chordDrag";

const SONG = "[Verse]\n[G]Hello [C]darling\nso [Am]long\n[Chorus]\nla [D7]la";

describe("chordSpans", () => {
  it("finds the inline chords and skips section headers", () => {
    expect(chordSpans(SONG).map((s) => [s.chord, SONG.slice(s.start, s.end)])).toEqual([
      ["G", "[G]"],
      ["C", "[C]"],
      ["Am", "[Am]"],
      ["D7", "[D7]"],
    ]);
  });

  it("skips brackets that aren't chords", () => {
    expect(chordSpans("hey [softly] [G]now")).toHaveLength(1);
  });

  it("finds the chord under a caret position, either edge included", () => {
    const g = SONG.indexOf("[G]");
    expect(chordSpanAt(SONG, g)?.chord).toBe("G");
    expect(chordSpanAt(SONG, g + 3)?.chord).toBe("G");
    expect(chordSpanAt(SONG, SONG.indexOf("Hello") + 2)).toBeNull();
    expect(chordSpanAt(SONG, 2)).toBeNull(); // inside [Verse]
  });
});

describe("moveChord", () => {
  const text = "[G]Hello [C]darling";
  const c = chordSpans(text)[1];

  it("moves a chord earlier", () => {
    expect(moveChord(text, c, text.indexOf("llo"))).toEqual({ text: "[G]He[C]llo darling", caret: 8 });
  });

  it("moves a chord later, counting from the text before the move", () => {
    const g = chordSpans(text)[0];
    expect(moveChord(text, g, text.indexOf("darling"))?.text).toBe("Hello [C][G]darling");
    expect(moveChord(text, g, text.length)?.text).toBe("Hello [C]darling[G]");
  });

  it("moves a chord to another line", () => {
    const song = "[G]one\ntwo";
    const r = moveChord(song, chordSpans(song)[0], song.indexOf("two") + 1);
    expect(r).toEqual({ text: "one\nt[G]wo", caret: 8 });
  });

  it("does nothing when dropped on itself", () => {
    expect(moveChord(text, c, c.start)).toBeNull();
    expect(moveChord(text, c, c.start + 1)).toBeNull();
    expect(moveChord(text, c, c.end)).toBeNull();
  });

  it("never lands inside another bracket", () => {
    expect(dropOffset(text, 1)).toBe(3);
    expect(moveChord(text, c, 1)?.text).toBe("[G][C]Hello darling");
    const head = "[Chorus]\nla";
    expect(dropOffset(head, 3)).toBe(8);
  });

  it("keeps every other character", () => {
    const r = moveChord(SONG, chordSpans(SONG)[3], 0)!;
    expect(r.text.replace("[D7]", "")).toBe(SONG.replace("[D7]", ""));
    expect(r.text.startsWith("[D7]")).toBe(true);
  });
});
