import type { KeyValueStore, TrackerEvent } from "./types";

/** The browser's localStorage, or null where there is none or it is blocked. */
export function browserStorage(kind: "localStorage" | "sessionStorage" = "localStorage"): KeyValueStore | null {
  try {
    const s = (globalThis as unknown as Record<string, KeyValueStore | undefined>)[kind];
    return s ?? null;
  } catch {
    return null;
  }
}

/** Reads a JSON array, returning [] for anything missing, malformed or unreadable. */
export function readArray<T>(store: KeyValueStore | null, key: string): T[] {
  if (!store) return [];
  try {
    const raw = store.getItem(key);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v as T[]) : [];
  } catch {
    return [];
  }
}

/** Writes the newest `max` items, or removes the key when there are none. Returns false if storage refused. */
export function writeArray<T>(store: KeyValueStore | null, key: string, items: T[], max = Infinity): boolean {
  if (!store) return false;
  try {
    if (items.length) store.setItem(key, JSON.stringify(cap(items, max)));
    else store.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

/** Keeps the newest `max` items. */
export function cap<T>(items: T[], max: number): T[] {
  return items.length > max ? items.slice(items.length - max) : items;
}

/**
 * The visit id. A visit lasts while events keep coming at least every
 * `gapMs`; after a longer pause the next event starts a new one.
 */
export function sessionId(store: KeyValueStore | null, key: string, gapMs: number, now: number, newId: () => string = randomId): string {
  if (!store) return "no-session";
  try {
    const raw = store.getItem(key);
    const saved = raw ? (JSON.parse(raw) as { id: string; last: number }) : null;
    const id = saved && now - saved.last <= gapMs ? saved.id : newId();
    store.setItem(key, JSON.stringify({ id, last: now }));
    return id;
  } catch {
    return "no-session";
  }
}

export function randomId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  }
}

export type { KeyValueStore, TrackerEvent };
