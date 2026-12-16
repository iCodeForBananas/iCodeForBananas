import { describe, expect, it } from "vitest";
import { sessionize, type UiEvent } from "./journey";
import { pageKey, pageTimes, pageVisits } from "./pageTime";

function ev(session: string, t: number, kind: UiEvent["kind"], path: string, action = "page"): UiEvent {
  return { session, t, kind, action, label: kind === "view" ? path : action, path, workspace: "Music" };
}

describe("pageKey", () => {
  it("folds ids so every song's page adds up as one", () => {
    expect(pageKey("/music/songwriter/3f2a9c1e-77aa-4b1c-9d2e-0a1b2c3d4e5f/preview")).toBe("/music/songwriter/:id/preview");
    expect(pageKey("/music/songs/42")).toBe("/music/songs/:id");
    expect(pageKey("/music/chord-finder")).toBe("/music/chord-finder");
    expect(pageKey("/workout/timer/")).toBe("/workout/timer");
    expect(pageKey("/")).toBe("/");
    expect(pageKey("/x?y=1")).toBe("/x");
  });
});

describe("pageVisits", () => {
  const sessions = sessionize([
    ev("a", 0, "view", "/"),
    ev("a", 2_000, "click", "/", "home.open"),
    ev("a", 5_000, "view", "/workout/timer"),
    ev("a", 6_000, "section", "/workout/timer", "timer.rest-timer"),
    ev("a", 9_000, "click", "/workout/timer", "timer.start"),
    ev("a", 9_500, "click", "/workout/timer", "timer.stop"),
    ev("b", 0, "view", "/workout/timer"),
  ]);

  it("ends a view at the next view, or at the session's last event", () => {
    const visits = pageVisits(sessions);
    expect(visits.filter((v) => v.session === "a").map((v) => [v.page, v.durationMs, v.clicks])).toEqual([
      ["/", 5_000, 1],
      ["/workout/timer", 4_500, 2],
    ]);
    expect(visits.filter((v) => v.session === "b").map((v) => v.durationMs)).toEqual([null]);
  });

  it("rolls up by page with bounces for views nothing followed", () => {
    const rows = pageTimes(pageVisits(sessions));
    const timer = rows.find((r) => r.page === "/workout/timer")!;
    expect(timer).toMatchObject({ views: 2, timed: 1, bounces: 1, medianMs: 4_500, totalMs: 4_500, medianClicks: 1 });
    expect(rows[0].page).toBe("/");
  });
});
