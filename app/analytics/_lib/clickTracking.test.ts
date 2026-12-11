import { describe, expect, it } from "vitest";
import { actionOf, capEvents, labelOf, slug, tidy, type Nameable } from "./clickTracking";
import type { UiEvent } from "./journey";

function el(tagName: string, attrs: Record<string, string> = {}, text = ""): Nameable {
  return { tagName, textContent: text, getAttribute: (n) => attrs[n] ?? null };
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
  it("prefers the accessible name over text", () => {
    expect(labelOf(el("BUTTON", { "aria-label": "Close tuner" }, "×"))).toBe("Close tuner");
    expect(labelOf(el("BUTTON", {}, "  Save  song "))).toBe("Save song");
    expect(labelOf(el("INPUT", { placeholder: "Search" }))).toBe("Search");
    const card = { ...el("A", {}, "TunerPlay a string"), innerText: "Tuner\n\nPlay a string" };
    expect(labelOf(card)).toBe("Tuner");
  });
});

describe("actionOf", () => {
  it("uses the data-track name when there is one", () => {
    expect(actionOf(el("BUTTON", { "data-track": "header.sign-in" }, "Sign in"))).toBe("header.sign-in");
  });
  it("derives a name for an untagged control", () => {
    expect(actionOf(el("BUTTON", {}, "Save song"))).toBe("auto.button.save-song");
    expect(actionOf(el("INPUT", { type: "checkbox", "aria-label": "Loop" }))).toBe("auto.input-checkbox.loop");
    expect(actionOf(el("DIV", { role: "tab" }))).toBe("auto.tab.unnamed");
  });
});

describe("capEvents", () => {
  it("keeps the newest events", () => {
    const evs = [1, 2, 3].map((t) => ({ t }) as UiEvent);
    expect(capEvents(evs, 2).map((e) => e.t)).toEqual([2, 3]);
    expect(capEvents(evs, 5)).toHaveLength(3);
  });
});
