import { describe, expect, it } from "vitest";
import { defaultSections } from "./defaultTemplate";

describe("defaultSections", () => {
  it("lays out the default song structure in order", () => {
    expect(defaultSections().map((s) => `[${s.label}]`)).toEqual([
      "[INTRO]",
      "[CHORUS]",
      "[VERSE 1]",
      "[CHORUS]",
      "[VERSE 2]",
      "[CHORUS]",
      "[BRIDGE]",
      "[CHORUS]",
      "[CHORUS]",
      "[OUTRO]",
    ]);
  });

  it("gives every section its own id and no content", () => {
    const sections = defaultSections();
    expect(new Set(sections.map((s) => s.id)).size).toBe(sections.length);
    expect(sections.every((s) => s.content === "" && s.notes === "")).toBe(true);
  });
});
