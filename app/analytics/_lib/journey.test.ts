import { describe, expect, it } from "vitest";
import {
  actionCounts,
  actionDetail,
  LEFT,
  waitHistogram,
  annotateIntents,
  bottlenecks,
  chainOf,
  formatDuration,
  intentFlow,
  isLoop,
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
    expect(stepKey(ev("a", 0, "page", "/workout/timer", "view"))).toBe("view /workout/timer");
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
    expect(intentOf({ path: "/music/songwriter/abc/edit", workspace: "Music" })).toBe("Editing freeform");
    expect(intentOf({ path: "/music/songwriter/abc/preview", workspace: "Music" })).toBe("Viewing a song");
    expect(intentOf({ path: "/music/songwriter/share/abc", workspace: "Music" })).toBe("Viewing a song");
    expect(intentOf({ path: "/music/songwriter", workspace: "Music" })).toBe("Browsing songs");
    expect(intentOf({ path: "/workout/workout-tracker", workspace: "Workout" })).toBe("Viewing workouts");
    expect(intentOf({ path: "/music/tuner", workspace: "Music" })).toBe("Practicing music");
    expect(intentOf({ path: "/trading/trading-leaderboard", workspace: "Trading" })).toBe("Trading");
    expect(intentOf({ path: "/", workspace: "Home" })).toBe("Home");
  });

  const sessions = sessionize([
    at("a", 0, "/login", "view"),
    at("a", 20_000, "/login"),
    at("a", 90_000, "/music/songwriter/s1/edit", "view"),
    at("a", 100_000, "/music/songwriter/s1/edit"),
    at("a", 160_000, "/music/songwriter/s1/edit"),
    at("b", 0, "/login", "view"),
    at("b", 30_000, "/workout/workout-tracker", "view"),
    at("b", 40_000, "/workout/workout-tracker"),
  ]);

  it("splits sessions into visits and times each until the next intention", () => {
    const visits = intentVisits(sessions).filter((v) => v.session === "a");
    expect(visits.map((v) => [v.intent, v.end - v.start, v.next])).toEqual([
      ["Signing in", 90_000, "Editing freeform"],
      ["Editing freeform", 70_000, null],
    ]);
  });

  it("summarises time, first click and where people went next", () => {
    const signIn = intentSummary(intentVisits(sessions)).find((s) => s.intent === "Signing in")!;
    expect(signIn.visits).toBe(2);
    expect(signIn.medianMs).toBe(60_000);
    expect(signIn.totalMs).toBe(120_000);
    expect(signIn.firstClickMs).toBe(20_000);
    expect(signIn.exitRate).toBe(0);
    expect(signIn.topNext).toBe("Editing freeform");
  });

  it("feeds the funnel one step per intention", () => {
    const steps = funnel(intentSessions(sessions), ["Signing in", "Editing freeform"]);
    expect(steps.map((s) => s.reached)).toEqual([2, 1]);
    expect(steps[1].medianMs).toBe(90_000);
  });

  it("ranks whole-session paths", () => {
    const paths = intentPaths(sessions);
    expect(paths).toHaveLength(2);
    expect(paths.find((p) => p.path.includes("Viewing workouts"))!.medianMs).toEqual([30_000, 10_000]);
  });
});

describe("annotateIntents", () => {
  const e = (t: number, kind: UiEvent["kind"], action: string, label: string, path = "/music/songwriter/s1/preview"): UiEvent => ({
    session: "a",
    t,
    kind,
    action,
    label,
    path,
    workspace: "Music",
  });

  it("follows the song page's mode switch", () => {
    const out = annotateIntents([
      e(0, "view", "page", "/music/songwriter/s1/preview"),
      e(10, "click", "songwriter.top-bar.mode-change", "Edit lines"),
      e(20, "click", "x", "Bold"),
      e(30, "click", "songwriter.preview.done", "Done"),
      e(40, "click", "y", "Next"),
      e(50, "click", "songwriter.top-bar.mode-change", "Edit lines"),
      e(60, "view", "page", "/music/songwriter/s1/preview"),
    ]);
    expect(out.map((x) => x.intent)).toEqual([
      "Viewing a song",
      "Editing lines",
      "Editing lines",
      "Viewing a song",
      "Viewing a song",
      "Editing lines",
      "Viewing a song",
    ]);
  });

  it("calls the freeform page Editing freeform", () => {
    expect(annotateIntents([e(0, "view", "page", "/x", "/music/songwriter/s1/edit")])[0].intent).toBe("Editing freeform");
  });
});

describe("chains", () => {
  const s = (keys: string[], gap = 1000) =>
    sessionize(keys.map((k, i) => ev("a", i * gap, k)))[0];

  it("folds repeats and toggles into one step each", () => {
    const chain = chainOf(s(["open", "drums", "drums", "drums", "drums", "a", "b", "a", "b", "save"]));
    expect(chain.map((c) => [c.kind, c.keys.join("/"), c.count])).toEqual([
      ["single", "open", 1],
      ["repeat", "drums", 4],
      ["toggle", "a/b", 4],
      ["single", "save", 1],
    ]);
    expect(chain[1].end - chain[1].start).toBe(4000);
    expect(isLoop(chain[1])).toBe(true);
    expect(isLoop(chain[0])).toBe(false);
  });

  it("does not call a short back-and-forth a toggle", () => {
    expect(chainOf(s(["a", "b", "a", "c"])).map((c) => c.kind)).toEqual(["single", "single", "single", "single"]);
  });

  it("ranks actions by the time spent after them, and counts loops", () => {
    const sessions = [s(["open", "drums", "drums", "drums", "save"], 2000)];
    const rows = bottlenecks(sessions);
    const drums = rows.find((r) => r.key === "drums")!;
    expect(drums.count).toBe(3);
    expect(drums.totalMs).toBe(6000);
    expect(drums.loopSessions).toBe(1);
    expect(rows[0].key).toBe("drums");
    expect(rows.find((r) => r.key === "save")!.exits).toBe(1);
  });
});

describe("intentFlow", () => {
  it("lines intentions up by step with links between them", () => {
    const at = (session: string, t: number, path: string): UiEvent => ({ session, t, path, kind: "view", action: "page", label: path, workspace: "Other" });
    const sessions = sessionize([
      at("a", 0, "/login"),
      at("a", 5000, "/music/songwriter/s/edit"),
      at("b", 0, "/login"),
      at("b", 9000, "/workout/workout-tracker"),
      at("c", 0, "/login"),
    ]);
    const { nodes, links } = intentFlow(sessions);
    expect(nodes.find((n) => n.col === 0)).toMatchObject({ intent: "Signing in", sessions: 3, ended: 1 });
    expect(links.map((l) => [l.from, l.to, l.sessions])).toEqual(
      expect.arrayContaining([
        ["Signing in", "Editing freeform", 1],
        ["Signing in", "Viewing workouts", 1],
      ]),
    );
  });
});

describe("actionDetail", () => {
  it("lists every wait after an action and what came next", () => {
    const sessions = sessionize([
      ev("a", 0, "open"),
      ev("a", 2000, "drums"),
      ev("a", 5000, "save"),
      ev("b", 0, "open"),
      ev("b", 40_000, "drums"),
      ev("c", 0, "open"),
    ]);
    const d = actionDetail(sessions, "open");
    expect(d.count).toBe(3);
    expect(d.waits.sort((x, y) => x - y)).toEqual([2000, 40_000]);
    expect(d.next).toEqual([
      { key: "drums", count: 2, share: 2 / 3, medianMs: 21_000 },
      { key: LEFT, count: 1, share: 1 / 3, medianMs: null },
    ]);
  });

  it("buckets waits on a log scale", () => {
    const h = waitHistogram([500, 2000, 2500, 45_000, 20 * 60_000]);
    expect(h.find((b) => b.label === "1–3s")!.count).toBe(2);
    expect(h.find((b) => b.label === "30s–1m")!.count).toBe(1);
    expect(h.at(-1)!.count).toBe(1);
  });

  it("limits bottlenecks to one intention", () => {
    const sessions = sessionize([ev("a", 0, "x"), ev("a", 1000, "y")]);
    expect(bottlenecks(sessions, false, (e) => e.action === "x").map((r) => r.key)).toEqual(["x"]);
  });
});
