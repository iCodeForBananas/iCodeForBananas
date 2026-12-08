import { describe, expect, it } from "vitest";
import { replacePiece, splitPieces } from "./freeformPieces";

const SONG = ["My Song", "Key: G | Tempo: 90", "", "[Verse]", "[G]Hello [C]there", "", "[Chorus]", "[D]La la", ""].join("\n");

describe("splitPieces", () => {
  it("cuts before each section header", () => {
    expect(splitPieces(SONG)).toEqual([
      "My Song\nKey: G | Tempo: 90\n",
      "[Verse]\n[G]Hello [C]there\n",
      "[Chorus]\n[D]La la\n",
    ]);
  });

  it("joins back to the exact text", () => {
    expect(splitPieces(SONG).join("\n")).toBe(SONG);
    expect(splitPieces("").join("\n")).toBe("");
    expect(splitPieces("[Verse]\nla").join("\n")).toBe("[Verse]\nla");
  });

  it("keeps a header on the first line in the first piece", () => {
    expect(splitPieces("[Verse]\nla\n[Chorus]\nlo")).toEqual(["[Verse]\nla", "[Chorus]\nlo"]);
  });

  it("does not cut at chords", () => {
    expect(splitPieces("Title\n[G]word [C]word")).toEqual(["Title\n[G]word [C]word"]);
  });
});

describe("replacePiece", () => {
  it("swaps one piece and leaves the rest as they were", () => {
    const pieces = splitPieces(SONG);
    expect(replacePiece(pieces, 1, "[Verse]\n[Am]Changed\n")).toBe(SONG.replace("[G]Hello [C]there", "[Am]Changed"));
  });
});
