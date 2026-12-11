/**
 * The tracker: one delegated click listener, page views on demand, and
 * section views for anything tagged `data-track-view` once it is on screen.
 * No framework: call `page()` from your router's navigation hook.
 *
 * Events are kept in storage (newest last, capped) and handed to each
 * transport. Nothing here throws into the page: tracking must never break it.
 */
import { actionOf, INTERACTIVE_SELECTOR, labelOf, sectionLabelOf } from "./naming";
import { browserStorage, readArray, sessionId, writeArray } from "./storage";
import type { KeyValueStore, TrackerEvent, TrackerEventKind, Transport } from "./types";

export interface TrackerOptions {
  /** Storage key for recorded events. */
  storageKey?: string;
  /** Session-storage key for the visit id. */
  sessionKey?: string;
  /** Events kept on the device, newest last. */
  maxEvents?: number;
  /** A visit ends after this long with nothing recorded. */
  sessionGapMs?: number;
  /** Names a clickable element. */
  attribute?: string;
  /** Names a section, dialog, panel or form whose appearance is worth a step in the journey. */
  viewAttribute?: string;
  /** Overrides the label read off an element or section. */
  labelAttribute?: string;
  /** Share of a section that must be on screen to count as seen. */
  sectionThreshold?: number;
  /** Paths not to record, such as the analytics view itself. */
  ignore?: (path: string) => boolean;
  /** The app's grouping for a path, stored as `workspace`. */
  context?: (path: string) => string;
  /** Called with every recorded event. */
  transports?: Transport[];
  /** Where events are kept; defaults to localStorage. Null keeps nothing on the device. */
  storage?: KeyValueStore | null;
  /** Where the visit id is kept; defaults to sessionStorage. */
  sessionStorage?: KeyValueStore | null;
  now?: () => number;
  /** The current path; defaults to location.pathname. */
  currentPath?: () => string;
}

export interface Tracker {
  /** Attaches the click listener and starts watching for sections. Returns a stop function. */
  start(): () => void;
  /** Records a page view and resets which sections count as seen. */
  page(path?: string): void;
  /** Records a custom click-like action, for things a click listener can't see (keyboard shortcuts, drags). */
  track(action: string, label?: string): void;
  /** Records a section as seen, for sections the observer can't see (canvas overlays, virtual lists). */
  section(name: string, label?: string): void;
  /** Everything recorded on this device, oldest first. */
  events(): TrackerEvent[];
  clear(): void;
  /** Called after each recorded event and after clear(). Returns an unsubscribe function. */
  subscribe(fn: () => void): () => void;
}

export const DEFAULTS = {
  storageKey: "ui-events-v1",
  sessionKey: "ui-events-session",
  maxEvents: 5000,
  sessionGapMs: 30 * 60 * 1000,
  attribute: "data-track",
  viewAttribute: "data-track-view",
  labelAttribute: "data-track-label",
  sectionThreshold: 0.5,
} as const;

export function createTracker(options: TrackerOptions = {}): Tracker {
  const o = { ...DEFAULTS, ...options };
  const store = () => (options.storage !== undefined ? options.storage : browserStorage("localStorage"));
  const sessions = () => (options.sessionStorage !== undefined ? options.sessionStorage : browserStorage("sessionStorage"));
  const now = options.now ?? (() => Date.now());
  const currentPath = options.currentPath ?? (() => (typeof location === "undefined" ? "/" : location.pathname));
  const ignored = (p: string) => !!options.ignore?.(p);
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((fn) => safe(fn));
  /** Sections already counted since the last page view, by name. */
  let seen = new Set<string>();
  /** Set while started: looks at every tagged section again, for ones that stay mounted across pages. */
  let rescan: () => void = () => {};

  const record = (kind: TrackerEventKind, action: string, label: string, path = currentPath()) => {
    if (ignored(path)) return;
    const t = now();
    const event: TrackerEvent = { t, session: sessionId(sessions(), o.sessionKey, o.sessionGapMs, t), kind, action, label, path, workspace: options.context?.(path) ?? "" };
    const all = readArray<TrackerEvent>(store(), o.storageKey);
    all.push(event);
    writeArray(store(), o.storageKey, all, o.maxEvents);
    for (const send of options.transports ?? []) safe(() => send(event));
    notify();
  };

  const section = (name: string, label = "") => {
    if (seen.has(name)) return;
    seen.add(name);
    record("section", name, label);
  };

  return {
    page(path = currentPath()) {
      seen = new Set();
      record("view", "page", path, path);
      // A header or sidebar that stays mounted is seen again on the new page.
      rescan();
    },
    track: (action, label = "") => record("click", action, label),
    section,
    events: () => readArray<TrackerEvent>(store(), o.storageKey),
    clear() {
      writeArray(store(), o.storageKey, []);
      notify();
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    start() {
      if (typeof document === "undefined") return () => {};

      // Capture phase, so a handler that stops propagation still gets counted.
      const onClick = (e: MouseEvent) => {
        const target = e.target instanceof Element ? e.target : null;
        const el = target?.closest(INTERACTIVE_SELECTOR);
        if (!el) return;
        const label = labelOf(el, o.labelAttribute);
        record("click", actionOf(el, label, o.attribute), label);
      };
      document.addEventListener("click", onClick, true);

      const sections = watchSections(o.viewAttribute, o.sectionThreshold, (el) => {
        const name = el.getAttribute(o.viewAttribute);
        if (name) section(name, sectionLabelOf(el, o.labelAttribute));
      });
      rescan = sections.rescan;

      return () => {
        document.removeEventListener("click", onClick, true);
        sections.stop();
        rescan = () => {};
      };
    },
  };
}

/**
 * Calls `onSeen` when an element carrying `attribute` is at least
 * `threshold` on screen, including elements added later (dialogs, panels,
 * routes). Each element is reported once while it stays mounted, until rescan().
 */
function watchSections(attribute: string, threshold: number, onSeen: (el: Element) => void): { stop: () => void; rescan: () => void } {
  if (typeof IntersectionObserver === "undefined" || typeof MutationObserver === "undefined") return { stop: () => {}, rescan: () => {} };
  const selector = `[${attribute}]`;
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        // A section taller than the screen never gets to `threshold` of itself; filling that share of the screen counts too.
        const fillsScreen = !!entry.rootBounds && entry.intersectionRect.height >= entry.rootBounds.height * threshold;
        if (entry.intersectionRatio < threshold && !fillsScreen) continue;
        io.unobserve(entry.target);
        onSeen(entry.target);
      }
    },
    { threshold: [0, 0.1, 0.25, threshold, 1] },
  );
  const observe = (root: ParentNode) => {
    if (root instanceof Element && root.matches(selector)) io.observe(root);
    root.querySelectorAll(selector).forEach((el) => io.observe(el));
  };
  const mo = new MutationObserver((records) => {
    for (const r of records) r.addedNodes.forEach((n) => n instanceof Element && observe(n));
  });
  observe(document);
  mo.observe(document.documentElement, { childList: true, subtree: true });
  return {
    stop: () => {
      io.disconnect();
      mo.disconnect();
    },
    // Unobserve first: observing an element again fires a fresh entry for it.
    rescan: () => {
      document.querySelectorAll(selector).forEach((el) => io.unobserve(el));
      observe(document);
    },
  };
}

function safe(fn: () => void): void {
  try {
    fn();
  } catch {
    // A broken listener or transport is not the page's problem.
  }
}
