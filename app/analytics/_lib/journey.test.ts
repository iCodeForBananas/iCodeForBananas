import { describe, expect, it } from "vitest";
import {
  actionCounts,
  formatDuration,
  funnel,
  intentOf,
  intentPaths,
  intentSessions,
  intentSummary,
  intentVisits,
  median,
  sessionize,
  stepKey,
  suggestFunnel,
  transitions,
  type UiEvent,
} from "./journey";

const MIN = 60_000;

function ev(session: string, t: number, action: string, label = "", kind: UiEvent["kind"] = "click"): UiEvent {
  return { session, t, action, label, kind, path: "/", workspace: "Music" };
}

describe("sessionize", () => {
  it("groups by session id, oldest event first, newest session first", () => {
    const out = sessionize([ev("a", 5, "x"), ev("b", 100, "y"), ev("a", 1, "w")]);
    expect(out.map((s) => s.id)).toEqual(["b", "a"]);
    expect(out[1].events.map((e) => e.action)).toEqual(["w", "x"]);
    expect(out[1].start).toBe(1);
    expect(out[1].end).toBe(5);
  });

  it("splits a session at a long idle gap", () => {
    const out = sessionize([ev("a", 0, "x"), ev("a", 31 * MIN, "y")]);
    expect(out).toHaveLength(2);
    expect(out.map((s) => s.id).sort()).toEqual(["a", "a#1"]);
  });
});

describe("stepKey", () => {
  it("names views by path and clicks by action, optionally with label", () => {
    expect(stepKey(ev("a", 0, "page", "/timer", "view"))).toBe("view /timer");
    expect(stepKey(ev("a", 0, "home.open", "Open Recorder"))).toBe("home.open");
    expect(stepKey(ev("a", 0, "home.open", "Open Recorder"), true)).toBe("home.open · Open Recorder");
  });
});

describe("funnel", () => {
  const sessions = sessionize([
    // a: start -> pick (10s) -> save (20s)
    ev("a", 0, "start"),
    ev("a", 10_000, "pick"),
    ev("a", 30_000, "save"),
    // b: start -> pick (30s), never saves
    ev("b", 0, "start"),
    ev("b", 30_000, "pick"),
    // c: saves before starting: only the first step counts
    ev("c", 0, "save"),
    ev("c", 1_000, "start"),
    // d: never starts
    ev("d", 0, "pick"),
  ]);

  it("counts sessions that reach each step in order", () => {
    const out = funnel(sessions, ["start", "pick", "save"]);
    expect(out.map((s) => s.reached)).toEqual([3, 2, 1]);
    expect(out[1].fromPrevious).toBeCloseTo(2 / 3);
    expect(out[2].fromPrevious).toBe(0.5);
    expect(out[2].fromStart).toBeCloseTo(1 / 3);
  });

  it("times each step from the previous one", () => {
    const out = funnel(sessions, ["start", "pick", "save"]);
    expect(out[0].medianMs).toBeNull();
    expect(out[1].medianMs).toBe(20_000);
    expect(out[1].meanMs).toBe(20_000);
    expect(out[2].medianMs).toBe(20_000);
  });

  it("handles an empty funnel and a step nobody reaches", () => {
    expect(funnel(sessions, [])).toEqual([]);
    const out = funnel(sessions, ["nope", "start"]);
    expect(out.map((s) => s.reached)).toEqual([0, 0]);
    expect(out[1].fromPrevious).toBe(0);
  });
});

describe("transitions and counts", () => {
  const sessions = sessionize([ev("a", 0, "x"), ev("a", 4, "y"), ev("b", 0, "x"), ev("b", 2, "y"), ev("b", 3, "z")]);

  it("counts consecutive pairs with the median gap", () => {
    const out = transitions(sessions);
    expect(out[0]).toEqual({ from: "x", to: "y", count: 2, medianMs: 3 });
    expect(out[1]).toEqual({ from: "y", to: "z", count: 1, medianMs: 1 });
  });

  it("counts actions and the sessions they appear in", () => {
    const out = actionCounts(sessions);
    expect(out.find((a) => a.key === "x")).toMatchObject({ count: 2, sessions: 2 });
    expect(out.find((a) => a.key === "z")).toMatchObject({ count: 1, sessions: 1 });
  });

  it("suggests the most travelled path", () => {
    expect(suggestFunnel(sessions, 4)).toEqual(["x", "y", "z"]);
    expect(suggestFunnel(sessions, 2)).toEqual(["x", "y"]);
    expect(suggestFunnel([], 3)).toEqual([]);
  });
});

describe("median and formatDuration", () => {
  it("takes the middle value", () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });

  it("formats short and long spans", () => {
    expect(formatDuration(null)).toBe("–");
    expect(formatDuration(400)).toBe("0.4s");
    expect(formatDuration(12_000)).toBe("12s");
    expect(formatDuration(185_000)).toBe("3m 05s");
    expect(formatDuration(62 * MIN)).toBe("1h 02m");
  });
});

describe("intentions", () => {
  const at = (session: string, t: number, path: string, kind: UiEvent["kind"] = "click", workspace = "Other"): UiEvent => ({
    session,
    t,
    path,
    kind,
    workspace,
    action: kind === "view" ? "page" : "x",
    label: path,
  });

  it("reads the intention off the page", () => {
    expect(intentOf({ path: "/login", workspace: "Other" })).toBe("Signing in");
    expect(intentOf({ path: "/reset-password", workspace: "Other" })).toBe("Signing in");
    expect(intentOf({ path: "/songwriter/abc/edit", workspace: "Music" })).toBe("Editing a song");
    expect(intentOf({ path: "/songwriter/abc/preview", workspace: "Music" })).toBe("Viewing a song");
    expect(intentOf({ path: "/songwriter/share/abc", workspace: "Music" })).toBe("Viewing a song");
    expect(intentOf({ path: "/songwriter", workspace: "Music" })).toBe("Browsing songs");
    expect(intentOf({ path: "/workout-tracker", workspace: "Workout" })).toBe("Viewing workouts");
    expect(intentOf({ path: "/tuner", workspace: "Music" })).toBe("Practicing music");
    expect(intentOf({ path: "/trading-leaderboard", workspace: "Trading" })).toBe("Trading");
    expect(intentOf({ path: "/", workspace: "Home" })).toBe("Home");
  });

  const sessions = sessionize([
    at("a", 0, "/login", "view"),
    at("a", 20_000, "/login"),
    at("a", 90_000, "/songwriter/s1/edit", "view"),
    at("a", 100_000, "/songwriter/s1/edit"),
    at("a", 160_000, "/songwriter/s1/edit"),
    at("b", 0, "/login", "view"),
    at("b", 30_000, "/workout-tracker", "view"),
    at("b", 40_000, "/workout-tracker"),
  ]);

  it("splits sessions into visits and times each until the next intention", () => {
    const visits = intentVisits(sessions).filter((v) => v.session === "a");
    expect(visits.map((v) => [v.intent, v.end - v.start, v.next])).toEqual([
      ["Signing in", 90_000, "Editing a song"],
      ["Editing a song", 70_000, null],
    ]);
  });

  it("summarises time, first click and where people went next", () => {
    const signIn = intentSummary(intentVisits(sessions)).find((s) => s.intent === "Signing in")!;
    expect(signIn.visits).toBe(2);
    expect(signIn.medianMs).toBe(60_000);
    expect(signIn.totalMs).toBe(120_000);
    expect(signIn.firstClickMs).toBe(20_000);
    expect(signIn.exitRate).toBe(0);
    expect(signIn.topNext).toBe("Editing a song");
  });

  it("feeds the funnel one step per intention", () => {
    const steps = funnel(intentSessions(sessions), ["Signing in", "Editing a song"]);
    expect(steps.map((s) => s.reached)).toEqual([2, 1]);
    expect(steps[1].medianMs).toBe(90_000);
  });

  it("ranks whole-session paths", () => {
    const paths = intentPaths(sessions);
    expect(paths).toHaveLength(2);
    expect(paths.find((p) => p.path.includes("Viewing workouts"))!.medianMs).toEqual([30_000, 10_000]);
  });
});
