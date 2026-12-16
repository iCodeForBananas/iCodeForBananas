import { describe, expect, it, vi } from "vitest";
import { createTracker } from "./tracker";
import { memoryStore } from "./memoryStore.test-helper";
import type { TrackerEvent } from "./types";

function setup(path = "/music/songs") {
  let t = 1000;
  let p = path;
  const sent: TrackerEvent[] = [];
  const tracker = createTracker({
    storage: memoryStore(),
    sessionStorage: memoryStore(),
    now: () => (t += 10),
    currentPath: () => p,
    context: (x) => (x.startsWith("/music/songs") ? "Music" : "Other"),
    ignore: (x) => x.startsWith("/analytics"),
    transports: [(e) => sent.push(e), () => { throw new Error("broken transport"); }],
  });
  return { tracker, sent, go: (next: string) => (p = next) };
}

describe("createTracker", () => {
  it("records page views, actions and sections with the app's context", () => {
    const { tracker } = setup();
    tracker.page();
    tracker.track("songs.open", "Wonderwall");
    tracker.section("songs.list", "Songs");
    const ev = tracker.events();
    expect(ev.map((e) => [e.kind, e.action, e.label, e.workspace])).toEqual([
      ["view", "page", "/music/songs", "Music"],
      ["click", "songs.open", "Wonderwall", "Music"],
      ["section", "songs.list", "Songs", "Music"],
    ]);
    expect(new Set(ev.map((e) => e.session)).size).toBe(1);
  });

  it("counts a section once per page view", () => {
    const { tracker } = setup();
    tracker.page();
    tracker.section("a");
    tracker.section("a");
    tracker.page();
    tracker.section("a");
    expect(tracker.events().filter((e) => e.kind === "section")).toHaveLength(2);
  });

  it("skips ignored paths", () => {
    const { tracker, go } = setup();
    go("/analytics");
    tracker.page();
    tracker.track("x");
    expect(tracker.events()).toEqual([]);
  });

  it("hands every event to the transports, surviving a broken one", () => {
    const { tracker, sent } = setup();
    tracker.track("x");
    expect(sent.map((e) => e.action)).toEqual(["x"]);
  });

  it("notifies subscribers and clears", () => {
    const { tracker } = setup();
    const fn = vi.fn();
    const off = tracker.subscribe(fn);
    tracker.track("x");
    tracker.clear();
    off();
    tracker.track("y");
    expect(fn).toHaveBeenCalledTimes(2);
    expect(tracker.events().map((e) => e.action)).toEqual(["y"]);
  });

  it("start() is a no-op without a DOM", () => {
    const { tracker } = setup();
    expect(() => tracker.start()()).not.toThrow();
  });
});
