/**
 * The Analytics workspace's arithmetic: recorded UI events in, sessions,
 * funnels and transitions out. Pure functions of their arguments, so the view
 * and the tests share one definition of "a journey".
 */

export type UiEventKind = "click" | "view";

export interface UiEvent {
  /** Epoch ms. */
  t: number;
  /** Visit id from the recorder; a long idle gap still splits it (see sessionize). */
  session: string;
  kind: UiEventKind;
  /** The element's data-track name, or "page" for a view. */
  action: string;
  /** What the person saw: the element's accessible name or text, or the path for a view. */
  label: string;
  path: string;
  /** Header workspace the page belongs to (Music, Trading, Workout, Education, Analytics) or "Other". */
  workspace: string;
}

export interface Session {
  id: string;
  events: UiEvent[];
  start: number;
  end: number;
}

/** A visit ends after this long with nothing recorded. */
export const SESSION_GAP_MS = 30 * 60 * 1000;

/**
 * Groups events into sessions: by the recorder's session id, then split
 * wherever two consecutive events are more than `gapMs` apart. Sessions come
 * back newest first; events inside each are oldest first.
 */
export function sessionize(events: UiEvent[], gapMs = SESSION_GAP_MS): Session[] {
  const byId = new Map<string, UiEvent[]>();
  for (const e of events) {
    const list = byId.get(e.session);
    if (list) list.push(e);
    else byId.set(e.session, [e]);
  }
  const out: Session[] = [];
  for (const [id, list] of byId) {
    list.sort((a, b) => a.t - b.t);
    let part = 0;
    let cur: UiEvent[] = [];
    const flush = () => {
      if (!cur.length) return;
      out.push({ id: part ? `${id}#${part}` : id, events: cur, start: cur[0].t, end: cur[cur.length - 1].t });
      part++;
      cur = [];
    };
    for (const e of list) {
      if (cur.length && e.t - cur[cur.length - 1].t > gapMs) flush();
      cur.push(e);
    }
    flush();
  }
  return out.sort((a, b) => b.start - a.start);
}

/**
 * The key a funnel step or a transition matches on. With `byLabel`, two
 * clicks on the same tagged control with different text (one card per tool,
 * say) count as different steps.
 */
export function stepKey(e: Pick<UiEvent, "kind" | "action" | "label">, byLabel = false): string {
  if (e.kind === "view") return `view ${e.label}`;
  return byLabel && e.label ? `${e.action} · ${e.label}` : e.action;
}

export interface FunnelStep {
  key: string;
  /** Sessions that reached this step, having reached every earlier one in order. */
  reached: number;
  /** reached / sessions that reached the previous step; 1 for the first. */
  fromPrevious: number;
  /** reached / sessions that reached the first step. */
  fromStart: number;
  /** Time from the previous step, over the sessions that made it. Null for the first step. */
  medianMs: number | null;
  meanMs: number | null;
}

/**
 * A strict, ordered funnel: a session reaches step n when step n happens
 * after it reached step n-1. Each step takes the first match after the
 * previous one, so the time between steps is the shortest path through.
 */
export function funnel(sessions: Session[], steps: string[], byLabel = false): FunnelStep[] {
  const reached = steps.map(() => 0);
  const gaps: number[][] = steps.map(() => []);
  for (const s of sessions) {
    let i = 0;
    let prevT = 0;
    for (const e of s.events) {
      if (i >= steps.length) break;
      if (stepKey(e, byLabel) !== steps[i]) continue;
      reached[i]++;
      if (i > 0) gaps[i].push(e.t - prevT);
      prevT = e.t;
      i++;
    }
  }
  return steps.map((key, i) => ({
    key,
    reached: reached[i],
    fromPrevious: i === 0 ? 1 : ratio(reached[i], reached[i - 1]),
    fromStart: ratio(reached[i], reached[0]),
    medianMs: i === 0 ? null : median(gaps[i]),
    meanMs: i === 0 ? null : mean(gaps[i]),
  }));
}

export interface Transition {
  from: string;
  to: string;
  count: number;
  medianMs: number | null;
}

/** Every consecutive pair of events in a session, most frequent first. */
export function transitions(sessions: Session[], byLabel = false): Transition[] {
  const map = new Map<string, { from: string; to: string; gaps: number[] }>();
  for (const s of sessions) {
    for (let i = 1; i < s.events.length; i++) {
      const from = stepKey(s.events[i - 1], byLabel);
      const to = stepKey(s.events[i], byLabel);
      const k = `${from}\u0000${to}`;
      const entry = map.get(k) ?? { from, to, gaps: [] };
      entry.gaps.push(s.events[i].t - s.events[i - 1].t);
      map.set(k, entry);
    }
  }
  return [...map.values()]
    .map(({ from, to, gaps }) => ({ from, to, count: gaps.length, medianMs: median(gaps) }))
    .sort((a, b) => b.count - a.count || a.from.localeCompare(b.from));
}

export interface ActionCount {
  key: string;
  count: number;
  sessions: number;
  workspace: string;
}

/** How often each step key happened, and in how many sessions. */
export function actionCounts(sessions: Session[], byLabel = false): ActionCount[] {
  const map = new Map<string, { count: number; sessions: Set<string>; workspace: string }>();
  for (const s of sessions) {
    for (const e of s.events) {
      const k = stepKey(e, byLabel);
      const entry = map.get(k) ?? { count: 0, sessions: new Set<string>(), workspace: e.workspace };
      entry.count++;
      entry.sessions.add(s.id);
      map.set(k, entry);
    }
  }
  return [...map.entries()]
    .map(([key, v]) => ({ key, count: v.count, sessions: v.sessions.size, workspace: v.workspace }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function mean(xs: number[]): number | null {
  if (!xs.length) return null;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

function ratio(a: number, b: number): number {
  return b ? a / b : 0;
}

/** "0.4s", "12s", "3m 05s", "1h 02m". */
export function formatDuration(ms: number | null): string {
  if (ms == null) return "–";
  if (ms < 10_000) return `${(ms / 1000).toFixed(1)}s`;
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ${String(s % 60).padStart(2, "0")}s`;
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/**
 * The most travelled path, as a starting funnel: the most common first step
 * of a session, then at each step the most common next step not already in
 * the path, until `n` steps or no session goes further.
 */
export function suggestFunnel(sessions: Session[], n = 4, byLabel = false): string[] {
  if (!sessions.length) return [];
  const firsts = new Map<string, number>();
  for (const s of sessions) {
    const k = stepKey(s.events[0], byLabel);
    firsts.set(k, (firsts.get(k) ?? 0) + 1);
  }
  const path = [[...firsts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]];
  const all = transitions(sessions, byLabel);
  while (path.length < n) {
    const last = path[path.length - 1];
    const next = all.find((t) => t.from === last && !path.includes(t.to));
    if (!next) break;
    path.push(next.to);
  }
  return path;
}

/* ---------- Intentions ---------- */

/**
 * What the person was trying to do, read off the page an event happened on.
 * Order matters: the first rule that matches wins.
 */
export const INTENTS = [
  "Signing in",
  "Editing a song",
  "Viewing a song",
  "Browsing songs",
  "Viewing workouts",
  "Trading",
  "Practicing music",
  "Learning",
  "Home",
  "Other",
] as const;
export type Intent = (typeof INTENTS)[number];

export function intentOf(e: Pick<UiEvent, "path" | "workspace">): Intent {
  const p = e.path.replace(/\/+$/, "") || "/";
  if (/^\/(login|register|reset-password|auth)(\/|$)/.test(p)) return "Signing in";
  if (/^\/songwriter\/[^/]+\/edit$/.test(p)) return "Editing a song";
  if (/^\/songwriter\/share\/[^/]+$/.test(p) || /^\/songwriter\/[^/]+\/preview$/.test(p) || /^\/songs\/[^/]+/.test(p)) return "Viewing a song";
  if (p === "/songwriter" || p === "/songs") return "Browsing songs";
  if (/^\/workout-tracker(\/|$)/.test(p)) return "Viewing workouts";
  if (p === "/") return "Home";
  switch (e.workspace) {
    case "Trading":
      return "Trading";
    case "Workout":
      return "Viewing workouts";
    case "Music":
      return "Practicing music";
    case "Education":
      return "Learning";
    default:
      return "Other";
  }
}

/** One uninterrupted stretch of a session spent on a single intention. */
export interface IntentVisit {
  session: string;
  intent: Intent;
  start: number;
  /** When the next intention started, or the session's last event if none did. */
  end: number;
  events: UiEvent[];
  /** The intention that came next, or null when the session ended here. */
  next: Intent | null;
}

/** Splits each session wherever the intention changes. Visits come back in session order. */
export function intentVisits(sessions: Session[]): IntentVisit[] {
  const out: IntentVisit[] = [];
  for (const s of sessions) {
    const visits: IntentVisit[] = [];
    for (const e of s.events) {
      const intent = intentOf(e);
      const last = visits[visits.length - 1];
      if (last && last.intent === intent) {
        last.events.push(e);
        continue;
      }
      if (last) {
        last.end = e.t;
        last.next = intent;
      }
      visits.push({ session: s.id, intent, start: e.t, end: e.t, events: [e], next: null });
    }
    const tail = visits[visits.length - 1];
    if (tail) tail.end = tail.events[tail.events.length - 1].t;
    out.push(...visits);
  }
  return out;
}

export interface IntentSummary {
  intent: Intent;
  visits: number;
  sessions: number;
  /** Time spent before moving to the next intention (or the last event, for a session's final visit). */
  medianMs: number | null;
  totalMs: number;
  /** Median time from arriving to the first click. */
  firstClickMs: number | null;
  medianClicks: number | null;
  /** Share of visits after which the session ended. */
  exitRate: number;
  /** Most common intention that followed, if any. */
  topNext: Intent | null;
}

/** Per intention: how often, how long, and where people went after. Longest total time first. */
export function intentSummary(visits: IntentVisit[]): IntentSummary[] {
  const by = new Map<Intent, IntentVisit[]>();
  for (const v of visits) {
    const list = by.get(v.intent);
    if (list) list.push(v);
    else by.set(v.intent, [v]);
  }
  return [...by.entries()]
    .map(([intent, list]) => {
      const durations = list.map((v) => v.end - v.start);
      const nexts = new Map<Intent, number>();
      for (const v of list) if (v.next) nexts.set(v.next, (nexts.get(v.next) ?? 0) + 1);
      const topNext = [...nexts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
      return {
        intent,
        visits: list.length,
        sessions: new Set(list.map((v) => v.session)).size,
        medianMs: median(durations),
        totalMs: durations.reduce((a, b) => a + b, 0),
        firstClickMs: median(
          list.flatMap((v) => {
            const c = v.events.find((e) => e.kind === "click");
            return c ? [c.t - v.start] : [];
          }),
        ),
        medianClicks: median(list.map((v) => v.events.filter((e) => e.kind === "click").length)),
        exitRate: ratio(list.filter((v) => !v.next).length, list.length),
        topNext,
      };
    })
    .sort((a, b) => b.totalMs - a.totalMs || b.visits - a.visits);
}

/**
 * Sessions at the level of intentions: one event per visit, whose action is
 * the intention's name. Lets funnel(), transitions() and suggestFunnel() work
 * on intentions unchanged.
 */
export function intentSessions(sessions: Session[]): Session[] {
  const visits = intentVisits(sessions);
  const by = new Map<string, UiEvent[]>();
  for (const v of visits) {
    const e: UiEvent = { t: v.start, session: v.session, kind: "click", action: v.intent, label: v.intent, path: v.events[0].path, workspace: v.events[0].workspace };
    const list = by.get(v.session);
    if (list) list.push(e);
    else by.set(v.session, [e]);
  }
  return sessions.map((s) => ({ ...s, events: by.get(s.id) ?? [] }));
}

export interface IntentPath {
  path: Intent[];
  sessions: number;
  /** Median time spent in each intention along the path, for the sessions that took it. */
  medianMs: (number | null)[];
}

/** The most common whole-session journeys through intentions. */
export function intentPaths(sessions: Session[], limit = 8): IntentPath[] {
  const visits = intentVisits(sessions);
  const bySession = new Map<string, IntentVisit[]>();
  for (const v of visits) {
    const list = bySession.get(v.session);
    if (list) list.push(v);
    else bySession.set(v.session, [v]);
  }
  const map = new Map<string, { path: Intent[]; gaps: number[][]; sessions: number }>();
  for (const list of bySession.values()) {
    const path = list.map((v) => v.intent);
    const k = path.join(" → ");
    const entry = map.get(k) ?? { path, gaps: path.map(() => []), sessions: 0 };
    entry.sessions++;
    list.forEach((v, i) => entry.gaps[i].push(v.end - v.start));
    map.set(k, entry);
  }
  return [...map.values()]
    .map(({ path, gaps, sessions }) => ({ path, sessions, medianMs: gaps.map(median) }))
    .sort((a, b) => b.sessions - a.sessions || a.path.length - b.path.length)
    .slice(0, limit);
}
