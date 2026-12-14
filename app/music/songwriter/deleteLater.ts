"use client";

import { track } from "@/app/lib/analytics";
import { forgetSheet } from "./offlineCache";
import { forgetWrite, trackWrite } from "./pendingWrites";

/**
 * Deleting a song, with a way back.
 *
 * A delete takes the song out of the library at once but is not sent for
 * UNDO_MS, while the library shows an Undo. The row (and its revisions,
 * which the database deletes along with it) is only removed once that time is
 * up. The waiting deletes are kept in localStorage, so closing the tab during
 * the wait neither loses the delete nor sends it early: the next page that
 * loads this module sends whatever has come due.
 *
 * Nothing about this is on the server, so a song waiting here is still on
 * the server (and its share link still works) until the delete goes out.
 */

export const UNDO_MS = 10_000;
const KEY = "songwriter:pendingDeletes";

export interface PendingDelete {
  id: string;
  title: string;
  /** When the delete is sent, in epoch ms. */
  due: number;
}

export interface DeleteState {
  pending: readonly PendingDelete[];
  /** Deleted on the server this session, so a stale list can't bring them back. */
  gone: ReadonlySet<string>;
  /** A delete the server refused, to say so; the song is back in the list. */
  error: string | null;
}

let state: DeleteState = { pending: [], gone: new Set(), error: null };
const listeners = new Set<() => void>();
const timers = new Map<string, ReturnType<typeof setTimeout>>();

function set(next: Partial<DeleteState>) {
  state = { ...state, ...next };
  if ("pending" in next) {
    try {
      localStorage.setItem(KEY, JSON.stringify(state.pending));
    } catch {}
  }
  listeners.forEach((l) => l());
}

export function subscribeDeletes(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
export const deleteState = (): DeleteState => state;
const EMPTY: DeleteState = { pending: [], gone: new Set(), error: null };
export const serverDeleteState = (): DeleteState => EMPTY;

/** True while a song is on its way out or gone: the library leaves it out. */
export const isDeleted = (s: DeleteState, id: string): boolean =>
  s.gone.has(id) || s.pending.some((p) => p.id === id);

/** The backend SDK loads on first use, like everywhere else in the library. */
const loadClient = async () => (await import("@/utils/backend/client")).createClient();

async function send(entry: PendingDelete) {
  timers.delete(entry.id);
  if (!state.pending.some((p) => p.id === entry.id)) return;
  // Row level security only lets the owner delete, and a refused delete
  // removes no row without an error, so the row count is what says it worked.
  const deleted = (async () => {
    const sb = await loadClient();
    if (!sb) throw new Error("no backend");
    const { data, error } = await sb.from("lead_sheets").delete().eq("id", entry.id).select("id");
    if (error || !data?.length) throw error ?? new Error("not deleted");
  })();
  const ok = await trackWrite(entry.id, deleted);
  const pending = state.pending.filter((p) => p.id !== entry.id);
  if (ok) {
    await forgetSheet(entry.id).catch(() => {});
    track("delete_song", { item_id: entry.id });
    set({ pending, gone: new Set(state.gone).add(entry.id) });
    return;
  }
  forgetWrite(entry.id);
  set({
    pending,
    error: `Couldn't delete "${entry.title || "Untitled"}". Check your connection and try again.`,
  });
}

function arm(entry: PendingDelete) {
  clearTimeout(timers.get(entry.id));
  timers.set(entry.id, setTimeout(() => void send(entry), Math.max(0, entry.due - Date.now())));
}

/** Take a song out of the library now, and delete it in UNDO_MS unless undone. */
export function scheduleDelete(id: string, title: string): void {
  const entry: PendingDelete = { id, title, due: Date.now() + UNDO_MS };
  set({ pending: [...state.pending.filter((p) => p.id !== id), entry], error: null });
  arm(entry);
}

/** Put a song back: its delete is never sent. */
export function undoDelete(id: string): void {
  clearTimeout(timers.get(id));
  timers.delete(id);
  set({ pending: state.pending.filter((p) => p.id !== id) });
}

export const clearDeleteError = (): void => set({ error: null });

// Deletes left waiting by a tab that closed: send the ones that have come due
// and wait out the rest.
if (typeof window !== "undefined") {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as PendingDelete[];
    if (Array.isArray(saved) && saved.length) {
      state = { ...state, pending: saved.filter((p) => p && typeof p.id === "string" && typeof p.due === "number") };
      state.pending.forEach(arm);
    }
  } catch {}
}
