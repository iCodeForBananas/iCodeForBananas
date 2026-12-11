import { describe, expect, it } from "vitest";
import { actionOf, labelOf, sectionLabelOf, slug, tidy, type Nameable } from "./naming";

function el(tagName: string, attrs: Record<string, string> = {}, text = "", heading?: Nameable): Nameable {
  return { tagName, textContent: text, getAttribute: (n) => attrs[n] ?? null, querySelector: () => heading ?? null };
}

describe("slug and tidy", () => {
  it("slugs camelCase and punctuation", () => {
    expect(slug("Open Recorder!")).toBe("open-recorder");
    expect(slug("chordFinder")).toBe("chord-finder");
    expect(slug("  ")).toBe("");
  });
  it("collapses whitespace and truncates", () => {
    expect(tidy("  a\n  b ")).toBe("a b");
    expect(tidy("x".repeat(80), 10)).toBe(`${"x".repeat(9)}…`);
  });
});

describe("labelOf", () => {
  it("prefers an explicit label, then the accessible name, then text", () => {
    expect(labelOf(el("BUTTON", { "data-track-label": "Save", "aria-label": "Save song" }))).toBe("Save");
    expect(labelOf(el("BUTTON", { "aria-label": "Close tuner" }, "×"))).toBe("Close tuner");
    expect(labelOf(el("BUTTON", {}, "  Save  song "))).toBe("Save song");
    expect(labelOf(el("INPUT", { placeholder: "Search" }))).toBe("Search");
  });
  it("takes the first rendered line of a card", () => {
    expect(labelOf({ ...el("A", {}, "TunerPlay a string"), innerText: "Tuner\n\nPlay a string" })).toBe("Tuner");
  });
});

describe("actionOf", () => {
  it("uses the tag when there is one, under any attribute name", () => {
    expect(actionOf(el("BUTTON", { "data-track": "header.sign-in" }, "Sign in"))).toBe("header.sign-in");
    expect(actionOf(el("BUTTON", { "data-ev": "x" }), "", "data-ev")).toBe("x");
  });
  it("derives a name for an untagged control", () => {
    expect(actionOf(el("BUTTON", {}, "Save song"))).toBe("auto.button.save-song");
    expect(actionOf(el("INPUT", { type: "checkbox", "aria-label": "Loop" }))).toBe("auto.input-checkbox.loop");
    expect(actionOf(el("DIV", { role: "tab" }))).toBe("auto.tab.unnamed");
  });
});

describe("sectionLabelOf", () => {
  it("names a section by its heading, never its whole text", () => {
    expect(sectionLabelOf(el("SECTION", {}, "Lots of body text", el("H2", {}, "Journey map")))).toBe("Journey map");
    expect(sectionLabelOf(el("SECTION", { "aria-label": "Filters" }, "body"))).toBe("Filters");
    expect(sectionLabelOf(el("SECTION", {}, "body"))).toBe("");
  });
});
