import { describe, expect, it } from "vitest";
import { hasLabel, labelsOf, normalizeLabels, parseLabels } from "./labels";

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
