import { describe, expect, it } from "vitest";
import { addToBrainDump, addToBrainDumpSections, tidyPhrase } from "./brainDump";

describe("tidyPhrase", () => {
  it("trims, single-spaces and capitalises", () => {
    expect(tidyPhrase("  the porch light   was on ")).toBe("The porch light was on");
    expect(tidyPhrase("   ")).toBe("");
  });
});

describe("addToBrainDump", () => {
  it("makes the section above the first section, below the title and key", () => {
    const song = "My Song\nKey: G  Tempo: 90\n\n[Verse 1]\n[G]Hello";
    expect(addToBrainDump(song, "i miss the old house")).toBe(
      "My Song\nKey: G  Tempo: 90\n\n[Brain Dump]\nI miss the old house\n\n[Verse 1]\n[G]Hello",
    );
  });

  it("adds each new phrase under the last one", () => {
    let song = "My Song\n\n[Verse 1]\nHello";
    song = addToBrainDump(song, "first thought");
    song = addToBrainDump(song, "second thought");
    expect(song).toBe("My Song\n\n[Brain Dump]\nFirst thought\nSecond thought\n\n[Verse 1]\nHello");
  });

  it("finds the section wherever it was moved to", () => {
    const song = "My Song\n\n[Chorus]\nLa\n\n[brain dump]\nOne\n";
    expect(addToBrainDump(song, "two")).toBe("My Song\n\n[Chorus]\nLa\n\n[brain dump]\nOne\nTwo\n");
  });

  it("starts a song that has no sections yet", () => {
    expect(addToBrainDump("", "hello")).toBe("Untitled\n\n[Brain Dump]\nHello");
    expect(addToBrainDump("New Song\n\n", "hello")).toBe("New Song\n\n[Brain Dump]\nHello");
  });

  it("ignores silence", () => {
    expect(addToBrainDump("Song", "  ")).toBe("Song");
  });

  it("does not take a chord line for a section", () => {
    const song = "Song\n[G]\n[Verse]\nx";
    expect(addToBrainDump(song, "hi")).toBe("Song\n[G]\n[Brain Dump]\nHi\n\n[Verse]\nx");
  });
});

describe("addToBrainDumpSections", () => {
  const verse = { id: "v", type: "verse", label: "Verse 1", content: "[G]Hello", notes: "" };
  const id = () => "new";

  it("makes the section first in the song", () => {
    expect(addToBrainDumpSections([verse], "first thought", id)).toEqual([
      { id: "new", type: "other", label: "Brain Dump", content: "First thought", notes: "" },
      verse,
    ]);
  });

  it("adds under what's already there, wherever the section sits", () => {
    const dump = { id: "d", type: "other", label: "brain dump", content: "One\n\n", notes: "" };
    expect(addToBrainDumpSections([verse, dump], "two", id)[1].content).toBe("One\nTwo");
  });

  it("ignores silence", () => {
    expect(addToBrainDumpSections([verse], " ", id)).toEqual([verse]);
  });
});
