import { describe, expect, it } from "vitest";
import {
  anchorFor,
  canManage,
  cleanQuote,
  layoutComments,
  lineKey,
  locate,
  lyricOf,
  type AnchorSection,
  type SongComment,
} from "./commentAnchors";

const SONG: AnchorSection[] = [
  { id: "v1", content: "[G]Driving down an [D]empty road\n[Em]windows down\n\n[C]radio low" },
  { id: "c1", content: "[G]Oh the [D]night\n[C]takes me home" },
  { id: "v2", content: "[G]Second verse [D]starts\n[Em]and it ends" },
  { id: "c2", content: "[G]Oh the [D]night\n[C]takes me home" },
];

const comment = (over: Partial<SongComment>): SongComment => ({
  id: "x",
  user_id: "u1",
  author_name: "jamie",
  body: "hm",
  created_at: "2026-12-01T00:00:00Z",
  resolved_at: null,
  resolved_by: null,
  section_id: null,
  section_index: null,
  line_index: null,
  line_text: null,
  quote: null,
  ...over,
});

describe("lyricOf", () => {
  it("drops chords, directives and the timing marker", () => {
    expect(lyricOf("@0:12 [G]Driving  down an [D]empty road")).toBe("Driving down an empty road");
    expect(lyricOf("{comment: soft} [Em]windows")).toBe("windows");
  });
});

describe("cleanQuote", () => {
  it("keeps one line of text, and not too much of it", () => {
    expect(cleanQuote("  empty\n road ")).toBe("empty road");
    expect(cleanQuote("   ")).toBeNull();
    expect(cleanQuote("a".repeat(900))!.length).toBe(500);
  });
});

describe("anchorFor", () => {
  it("records the section, the line and its text", () => {
    expect(anchorFor(SONG, 0, 1, "windows")).toEqual({
      section_id: "v1",
      section_index: 0,
      line_index: 1,
      line_text: "[Em]windows down",
      quote: "windows",
    });
  });
});

describe("locate", () => {
  it("leaves a comment without a line as a general one", () => {
    expect(locate(comment({}), SONG)).toEqual({ kind: "general", orphaned: false });
  });

  it("finds the line where it was", () => {
    expect(locate(anchorFor(SONG, 0, 1), SONG)).toEqual({ kind: "line", sectionIndex: 0, lineIndex: 1, changed: false });
  });

  it("follows the line when lines are added above it", () => {
    const anchor = anchorFor(SONG, 0, 3);
    const edited = [{ ...SONG[0], content: "[G]new first line\n" + SONG[0].content }, ...SONG.slice(1)];
    expect(locate(anchor, edited)).toEqual({ kind: "line", sectionIndex: 0, lineIndex: 4, changed: false });
  });

  it("keeps to its own chorus when the chorus repeats", () => {
    expect(locate(anchorFor(SONG, 3, 1), SONG)).toMatchObject({ sectionIndex: 3, lineIndex: 1 });
    expect(locate(anchorFor(SONG, 1, 1), SONG)).toMatchObject({ sectionIndex: 1, lineIndex: 1 });
  });

  it("goes by position among repeats when section ids were replaced", () => {
    const renamed = SONG.map((s, i) => ({ ...s, id: `new${i}` }));
    expect(locate(anchorFor(SONG, 3, 0), renamed)).toMatchObject({ sectionIndex: 3, lineIndex: 0, changed: false });
  });

  it("finds the line by its words when its chords changed, and says it changed", () => {
    const edited = [{ ...SONG[0], content: SONG[0].content.replace("[Em]windows", "[Am]windows") }, ...SONG.slice(1)];
    expect(locate(anchorFor(SONG, 0, 1), edited)).toEqual({ kind: "line", sectionIndex: 0, lineIndex: 1, changed: true });
  });

  it("finds the selected words when the rest of the line was rewritten", () => {
    const anchor = anchorFor(SONG, 0, 0, "empty road");
    const edited = [{ ...SONG[0], content: "[C]radio on\n[G]Walking down an [D]empty road" }, ...SONG.slice(1)];
    expect(locate(anchor, edited)).toEqual({ kind: "line", sectionIndex: 0, lineIndex: 1, changed: true });
  });

  it("falls back to the same place when the words are all gone", () => {
    const anchor = anchorFor(SONG, 2, 1, "it ends");
    const edited = SONG.map((s) => (s.id === "v2" ? { ...s, content: "[G]Rewritten\n[Em]completely" } : s));
    expect(locate(anchor, edited)).toEqual({ kind: "line", sectionIndex: 2, lineIndex: 1, changed: true });
  });

  it("gives up and goes general when the place is gone too", () => {
    const anchor = anchorFor(SONG, 2, 1);
    const edited = SONG.filter((s) => s.id !== "v2" && s.id !== "c2");
    expect(locate(anchor, edited)).toEqual({ kind: "general", orphaned: true });
  });
});

describe("layoutComments", () => {
  const onLine = comment({ id: "a", ...anchorFor(SONG, 0, 1), created_at: "2026-12-02T00:00:00Z" });
  const earlier = comment({ id: "b", ...anchorFor(SONG, 0, 1), created_at: "2026-12-01T00:00:00Z" });
  const done = comment({ id: "c", ...anchorFor(SONG, 1, 0), resolved_at: "2026-12-03T00:00:00Z", resolved_by: "owner" });
  const general = comment({ id: "d" });

  it("groups by line, oldest first, and hides resolved comments", () => {
    const layout = layoutComments([onLine, done, general, earlier], SONG);
    expect(layout.byLine.get(lineKey(0, 1))!.map((p) => p.comment.id)).toEqual(["b", "a"]);
    expect(layout.byLine.has(lineKey(1, 0))).toBe(false);
    expect(layout.general.map((p) => p.comment.id)).toEqual(["d"]);
    expect([layout.open, layout.resolved]).toEqual([3, 1]);
  });

  it("shows resolved comments when asked", () => {
    const layout = layoutComments([done], SONG, { showResolved: true });
    expect(layout.byLine.get(lineKey(1, 0))!.map((p) => p.comment.id)).toEqual(["c"]);
  });
});

describe("canManage", () => {
  it("lets the author and the song's owner, and nobody else", () => {
    const c = comment({ user_id: "author" });
    expect(canManage(c, "author", "owner")).toBe(true);
    expect(canManage(c, "owner", "owner")).toBe(true);
    expect(canManage(c, "someone", "owner")).toBe(false);
    expect(canManage(c, null, "owner")).toBe(false);
  });
});
