import { describe, expect, it } from "vitest";
import { stepLine } from "./lineStep";

const song = ["a\nb\nc", "d\ne"];

describe("stepLine", () => {
  it("moves down and up within a section", () => {
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 0 }, 1)).toEqual({ sectionIndex: 0, lineIndex: 1 });
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 2 }, -1)).toEqual({ sectionIndex: 0, lineIndex: 1 });
  });

  it("crosses section boundaries", () => {
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 2 }, 1)).toEqual({ sectionIndex: 1, lineIndex: 0 });
    expect(stepLine(song, { sectionIndex: 1, lineIndex: 0 }, -1)).toEqual({ sectionIndex: 0, lineIndex: 2 });
  });

  it("stops at the ends of the song", () => {
    expect(stepLine(song, { sectionIndex: 1, lineIndex: 1 }, 1)).toBeNull();
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 0 }, -1)).toBeNull();
  });

  it("treats an empty section as one blank line", () => {
    expect(stepLine(["a", "", "b"], { sectionIndex: 0, lineIndex: 0 }, 1)).toEqual({ sectionIndex: 1, lineIndex: 0 });
  });

  it("stays on the same index going down from a removed line", () => {
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 1 }, 1, true)).toEqual({ sectionIndex: 0, lineIndex: 1 });
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 2 }, 1, true)).toEqual({ sectionIndex: 1, lineIndex: 0 });
    expect(stepLine(song, { sectionIndex: 0, lineIndex: 1 }, -1, true)).toEqual({ sectionIndex: 0, lineIndex: 0 });
  });
});
