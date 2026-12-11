/** What happened: a press on a control, a page shown, or a tagged section seen. */
export type TrackerEventKind = "click" | "view" | "section";

export interface TrackerEvent {
  /** Epoch ms, browser clock. */
  t: number;
  /** Visit id; a visit ends after `sessionGapMs` with nothing recorded. */
  session: string;
  kind: TrackerEventKind;
  /** The data-track name for a click, data-track-view for a section, "page" for a view. */
  action: string;
  /** What the person saw: a control's accessible name or text, a section's heading, or the path for a view. */
  label: string;
  path: string;
  /** The app's own grouping for the path (a workspace, area, product…), from the `context` option. */
  workspace: string;
}

/** The part of the Web Storage API the tracker uses, so tests and other runtimes can pass their own. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Receives every recorded event, after it is stored. Must not throw; if it does, the error is swallowed. */
export type Transport = (event: TrackerEvent) => void;
