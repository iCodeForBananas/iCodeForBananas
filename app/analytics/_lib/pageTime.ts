/**
 * Time on page: how long each page view lasted, rolled up by page. A view
 * lasts until the session's next page view; the last view in a session
 * lasts until its last recorded event, since nothing marks when the tab
 * was closed. A view with nothing after it at all has no measurable time
 * and counts as a bounce.
 */
import { intentOf, mean, median, quantile, type Intent, type Session } from "./journey";

/** /music/songwriter/3f2a…/preview -> /music/songwriter/:id/preview, so every song's page adds up as one page. */
export function pageKey(path: string): string {
  return (
    path
      .split("?")[0]
      .split("/")
      .map((seg) => (/^\d+$/.test(seg) || /^[0-9a-f-]{8,}$/i.test(seg) || (/^[A-Za-z0-9_-]{16,}$/.test(seg) && /\d/.test(seg)) ? ":id" : seg))
      .join("/")
      .replace(/(.)\/$/, "$1") || "/"
  );
}

export interface PageVisit {
  session: string;
  page: string;
  path: string;
  workspace: string;
  intent: Intent;
  start: number;
  /** Null when nothing came after the view. */
  durationMs: number | null;
  /** Clicks during the view. */
  clicks: number;
}

/** Every page view in the sessions, with how long it lasted. */
export function pageVisits(sessions: Session[]): PageVisit[] {
  const out: PageVisit[] = [];
  for (const s of sessions) {
    let cur: PageVisit | null = null;
    let lastT = 0;
    const close = () => {
      if (cur) cur.durationMs = lastT > cur.start ? lastT - cur.start : null;
    };
    for (const e of s.events) {
      if (e.kind === "view") {
        if (cur) {
          lastT = e.t;
          close();
        }
        cur = { session: s.id, page: pageKey(e.path), path: e.path, workspace: e.workspace, intent: intentOf(e), start: e.t, durationMs: null, clicks: 0 };
        out.push(cur);
      } else if (cur) {
        if (e.kind === "click") cur.clicks++;
      }
      lastT = e.t;
    }
    close();
  }
  return out;
}

export interface PageTime {
  page: string;
  workspace: string;
  views: number;
  /** Views with a measurable time. */
  timed: number;
  bounces: number;
  medianMs: number | null;
  meanMs: number | null;
  p90Ms: number | null;
  totalMs: number;
  /** Median clicks per view. */
  medianClicks: number | null;
}

/** Pages by total time spent on them, most first. */
export function pageTimes(visits: PageVisit[]): PageTime[] {
  const by = new Map<string, PageVisit[]>();
  for (const v of visits) {
    const list = by.get(v.page);
    if (list) list.push(v);
    else by.set(v.page, [v]);
  }
  return [...by.entries()]
    .map(([page, list]) => {
      const times = list.flatMap((v) => (v.durationMs == null ? [] : [v.durationMs]));
      return {
        page,
        workspace: list[0].workspace,
        views: list.length,
        timed: times.length,
        bounces: list.length - times.length,
        medianMs: median(times),
        meanMs: mean(times),
        p90Ms: quantile(times, 0.9),
        totalMs: times.reduce((a, b) => a + b, 0),
        medianClicks: median(list.map((v) => v.clicks)),
      };
    })
    .sort((a, b) => b.totalMs - a.totalMs || b.views - a.views || a.page.localeCompare(b.page));
}
