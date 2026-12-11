/**
 * Records UI clicks and page views on this device for the Analytics
 * workspace. One delegated listener (see ClickTracker) reads the
 * `data-track` name off the clicked control; controls without one still
 * count, under a name derived from their role and text, so nothing the
 * person clicks goes missing between tagging passes.
 *
 * Events live in localStorage, newest last, capped at MAX_EVENTS, and are
 * also queued for the backend (see remote.ts) so the view can show every
 * visitor's journeys. Nothing here throws: recording must never break the page.
 */

import type { UiEvent } from "./journey";
import { SESSION_GAP_MS } from "./journey";
import { queueRemote } from "./remote";

export const EVENTS_KEY = "ui-events-v1";
const SESSION_KEY = "ui-events-session";
export const MAX_EVENTS = 5000;
/** Fired on window after each recorded event, so an open Analytics view can refresh. */
export const RECORDED_EVENT = "ui-event-recorded";

/** Anything a person can click that does something. */
export const INTERACTIVE_SELECTOR = [
  "[data-track]",
  "button",
  "a[href]",
  "summary",
  "select",
  "textarea",
  "input:not([type=hidden])",
  "label[for]",
  "[role=button]",
  "[role=link]",
  "[role=tab]",
  "[role=menuitem]",
  "[role=menuitemradio]",
  "[role=menuitemcheckbox]",
  "[role=option]",
  "[role=switch]",
  "[role=checkbox]",
  "[role=radio]",
  "[role=slider]",
  "[onclick]",
].join(",");

/** Lowercase words joined by hyphens, at most 40 characters. */
export function slug(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
}

/** Collapses whitespace and trims to `max` characters. */
export function tidy(text: string | null | undefined, max = 60): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/** The minimum of an Element that naming needs; lets tests pass plain objects. */
export interface Nameable {
  tagName: string;
  textContent: string | null;
  /** Rendered text, line breaks kept; absent outside a browser. */
  innerText?: string;
  getAttribute(name: string): string | null;
}

/** The first line a person reads on the control: a card's title rather than title and blurb run together. */
function visibleText(el: Nameable): string {
  const text = typeof el.innerText === "string" && el.innerText.trim() ? el.innerText : (el.textContent ?? "");
  return text.split(/\n+/).map((l) => l.trim()).find(Boolean) ?? "";
}

/** What a person would call this control: its accessible name, else its text. */
export function labelOf(el: Nameable): string {
  return tidy(
    el.getAttribute("data-track-label") ||
      el.getAttribute("aria-label") ||
      el.getAttribute("title") ||
      visibleText(el) ||
      el.getAttribute("placeholder") ||
      el.getAttribute("name") ||
      el.getAttribute("alt") ||
      el.getAttribute("value") ||
      "",
  );
}

/**
 * The event name for a control: its data-track if tagged, otherwise
 * `auto.<role>.<label>`, so untagged controls are visible in the Analytics
 * view as work left to tag rather than silently dropped.
 */
export function actionOf(el: Nameable, label = labelOf(el)): string {
  const tagged = el.getAttribute("data-track");
  if (tagged) return tagged;
  const role = el.getAttribute("role") || (el.getAttribute("type") ? `${el.tagName}-${el.getAttribute("type")}` : el.tagName);
  return `auto.${slug(role) || "element"}.${slug(label) || "unnamed"}`;
}

export function loadEvents(): UiEvent[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(EVENTS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? (parsed as UiEvent[]) : [];
  } catch {
    return [];
  }
}

export function clearEvents(): void {
  try {
    localStorage.removeItem(EVENTS_KEY);
    window.dispatchEvent(new Event(RECORDED_EVENT));
  } catch {
    // Storage unavailable: nothing to clear.
  }
}

/** Keeps the newest `max` events. */
export function capEvents(events: UiEvent[], max = MAX_EVENTS): UiEvent[] {
  return events.length > max ? events.slice(events.length - max) : events;
}

/**
 * This tab's visit id. A visit lasts while events keep coming at least every
 * SESSION_GAP_MS; after a longer pause the next event starts a new one.
 */
export function currentSession(now = Date.now()): string {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    const saved = raw ? (JSON.parse(raw) as { id: string; last: number }) : null;
    const id = saved && now - saved.last <= SESSION_GAP_MS ? saved.id : newId();
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id, last: now }));
    return id;
  } catch {
    return "no-session";
  }
}

function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function recordEvent(e: Omit<UiEvent, "session">): void {
  if (typeof window === "undefined") return;
  try {
    const events = loadEvents();
    const full: UiEvent = { ...e, session: currentSession(e.t) };
    events.push(full);
    localStorage.setItem(EVENTS_KEY, JSON.stringify(capEvents(events)));
    queueRemote(full);
    window.dispatchEvent(new Event(RECORDED_EVENT));
  } catch {
    // Full or blocked storage: drop the event rather than the page.
  }
}
