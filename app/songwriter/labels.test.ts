import { describe, expect, it } from "vitest";
import { allLabels, completeLabel, hasLabel, labelsOf, normalizeLabels, parseLabels, suggestLabels } from "./labels";

describe("parseLabels", () => {
  it("splits on commas and trims", () => {
    expect(parseLabels("demo recorded,  needs bridge ,pitching")).toEqual(["demo recorded", "needs bridge", "pitching"]);
  });

  it("drops blanks and collapses inner spaces", () => {
    expect(parseLabels(" , demo   recorded,, ")).toEqual(["demo recorded"]);
  });

  it("keeps a repeated label once, as first written", () => {
    expect(parseLabels("Demo, demo, DEMO, mixed")).toEqual(["Demo", "mixed"]);
  });

  it("holds nothing for a value that is not a string", () => {
    expect(parseLabels(undefined)).toEqual([]);
    expect(parseLabels(["demo"])).toEqual([]);
    expect(parseLabels("")).toEqual([]);
  });

  it("cuts a label that runs on", () => {
    expect(parseLabels("x".repeat(100))[0]).toHaveLength(40);
  });
});

describe("normalizeLabels", () => {
  it("is the clean comma-separated string", () => {
    expect(normalizeLabels("demo ,, needs bridge,demo")).toBe("demo, needs bridge");
    expect(normalizeLabels(" , ")).toBe("");
  });
});

describe("labelsOf and hasLabel", () => {
  it("reads metadata of any shape", () => {
    expect(labelsOf(null)).toEqual([]);
    expect(labelsOf({ favorite: true })).toEqual([]);
    expect(labelsOf({ labels: "a, b" })).toEqual(["a", "b"]);
  });

  it("matches a label whatever its case", () => {
    expect(hasLabel({ labels: "Demo Recorded, pitching" }, " demo  recorded ")).toBe(true);
    expect(hasLabel({ labels: "Demo Recorded" }, "demo")).toBe(false);
  });
});

describe("allLabels", () => {
  it("lists each label once, alphabetically, as first spelled", () => {
    const songs = [
      { metadata: { labels: "pitching, Demo recorded" } },
      { metadata: { labels: "demo recorded, needs bridge" } },
      { metadata: null },
      {},
    ];
    expect(allLabels(songs)).toEqual(["Demo recorded", "needs bridge", "pitching"]);
  });
});

describe("suggestLabels", () => {
  const known = ["demo recorded", "needs bridge", "needs lyrics", "pitching"];

  it("offers every unused label before anything is typed", () => {
    expect(suggestLabels("", known)).toEqual(known);
    expect(suggestLabels("pitching, ", known)).toEqual(["demo recorded", "needs bridge", "needs lyrics"]);
  });

  it("narrows to what fits the label being typed", () => {
    expect(suggestLabels("pitching, NEED", known)).toEqual(["needs bridge", "needs lyrics"]);
    expect(suggestLabels("bri", known)).toEqual(["needs bridge"]);
  });

  it("does not offer a label already typed out in full", () => {
    expect(suggestLabels("Pitching", known)).toEqual([]);
  });

  it("stops at the limit", () => {
    expect(suggestLabels("", known, 2)).toHaveLength(2);
  });
});

describe("completeLabel", () => {
  it("swaps the fragment for the chosen label and leaves room for the next", () => {
    expect(completeLabel("pitching, nee", "needs bridge")).toBe("pitching, needs bridge, ");
    expect(completeLabel("", "pitching")).toBe("pitching, ");
    expect(completeLabel("dem", "demo recorded")).toBe("demo recorded, ");
  });
});
