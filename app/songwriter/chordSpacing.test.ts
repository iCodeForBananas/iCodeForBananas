import { describe, expect, it } from "vitest";
import { insertChordSpaced, moveChordSpaced, removeChordSpaced } from "./chordSpacing";

describe("insertChordSpaced", () => {
  it("puts one space after a chord at the start of a line", () => {
    expect(insertChordSpaced("hello there", 0, "[G]").text).toBe("[G] hello there");
    expect(insertChordSpaced("   hello", 2, "[G]").text).toBe("[G] hello");
  });

  it("puts one space before a chord at the end of a line", () => {
    expect(insertChordSpaced("hello there", 11, "[G]").text).toBe("hello there [G]");
    expect(insertChordSpaced("hello there   ", 12, "[G]").text).toBe("hello there [G]");
  });

  it("puts one space either side of a chord between words", () => {
    expect(insertChordSpaced("hello there", 5, "[G]").text).toBe("hello [G] there");
    expect(insertChordSpaced("hello there", 6, "[G]").text).toBe("hello [G] there");
    expect(insertChordSpaced("hello    there", 7, "[G]")).toEqual({ text: "hello [G] there", caret: 9 });
  });

  it("spaces a chord from a chord next to it", () => {
    expect(insertChordSpaced("[C]hello", 3, "[G]").text).toBe("[C] [G] hello");
    expect(insertChordSpaced("hello[C]", 5, "[G]").text).toBe("hello [G] [C]");
  });

  it("leaves a chord dropped inside a word in the word", () => {
    expect(insertChordSpaced("hello", 2, "[G]")).toEqual({ text: "he[G]llo", caret: 5 });
  });

  it("puts a chord alone on a blank line", () => {
    expect(insertChordSpaced("", 0, "[G]").text).toBe("[G]");
    expect(insertChordSpaced("  ", 1, "[G]").text).toBe("[G]");
  });

  it("treats each line of a block on its own", () => {
    expect(insertChordSpaced("one\ntwo", 4, "[G]").text).toBe("one\n[G] two");
    expect(insertChordSpaced("one\ntwo", 3, "[G]").text).toBe("one [G]\ntwo");
  });
});

describe("removeChordSpaced", () => {
  it("closes the gap a chord leaves to one space", () => {
    expect(removeChordSpaced("a [G] b", 2, 5).text).toBe("a b");
    expect(removeChordSpaced("a [G]b", 2, 5).text).toBe("a b");
  });

  it("leaves no space at the start or end of a line", () => {
    expect(removeChordSpaced("[G] hello", 0, 3).text).toBe("hello");
    expect(removeChordSpaced("hello [G]", 6, 9).text).toBe("hello");
  });

  it("joins a word back up when the chord was inside it", () => {
    expect(removeChordSpaced("he[G]llo", 2, 5).text).toBe("hello");
  });
});

describe("moveChordSpaced", () => {
  it("moves a chord along a line, spaced at both ends", () => {
    const line = "[G] one two three";
    expect(moveChordSpaced(line, 0, 3, line.length).text).toBe("one two three [G]");
    expect(moveChordSpaced(line, 0, 3, line.indexOf("three")).text).toBe("one two [G] three");
    const end = "one two [G]";
    expect(moveChordSpaced(end, 8, 11, 0).text).toBe("[G] one two");
  });
});
