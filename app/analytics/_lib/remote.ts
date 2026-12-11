/**
 * Sends recorded UI events to the backend's ui_events table, and reads
 * everyone's back for the Analytics view (migrations/20261211000000_ui_events.sql).
 *
 * Events wait in a localStorage outbox and go out in batches, every
 * FLUSH_MS and when the tab is hidden, so a click never waits on the
 * network. A failed batch stays queued for the next try. Without a
 * configured backend all of this is a no-op. Nothing here throws.
 */

import { createClient } from "@/utils/backend/client";
import type { UiEvent } from "./journey";

export const OUTBOX_KEY = "ui-events-outbox-v1";
/** The outbox keeps at most this many unsent events, newest last. */
export const MAX_OUTBOX = 2000;
const BATCH = 200;
const FLUSH_MS = 15_000;
/** How many rows the view reads at most, newest kept. */
export const MAX_REMOTE_EVENTS = 50_000;
const PAGE = 1000;

/** A row as the table takes it: the recorded fields, nothing the server sets. */
export interface UiEventRow {
  t: number;
  session: string;
  kind: UiEvent["kind"];
  action: string;
  label: string;
  path: string;
  workspace: string;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** Trims each field to the table's length checks, so one long label can't fail a batch. */
export function toRow(e: UiEvent): UiEventRow {
  return {
    t: Math.round(e.t),
    session: clip(e.session, 100),
    kind: e.kind,
    action: clip(e.action, 200),
    label: clip(e.label ?? "", 200),
    path: clip(e.path, 500),
    workspace: clip(e.workspace, 40),
  };
}

export function fromRow(r: UiEventRow): UiEvent {
  return { t: Number(r.t), session: r.session, kind: r.kind, action: r.action, label: r.label, path: r.path, workspace: r.workspace };
}

function readOutbox(): UiEvent[] {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    const v = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(v) ? (v as UiEvent[]) : [];
  } catch {
    return [];
  }
}

function writeOutbox(events: UiEvent[]): void {
  try {
    if (events.length) localStorage.setItem(OUTBOX_KEY, JSON.stringify(events.slice(-MAX_OUTBOX)));
    else localStorage.removeItem(OUTBOX_KEY);
  } catch {
    // Full or blocked storage: these events stay on this device only.
  }
}

/** Queues an event for the backend. */
export function queueRemote(e: UiEvent): void {
  if (typeof window === "undefined" || !createClient()) return;
  const out = readOutbox();
  out.push(e);
  writeOutbox(out);
}

let flushing = false;

/** Sends the oldest queued batch, then the next, until the outbox is empty or a send fails. */
export async function flushOutbox(): Promise<void> {
  const db = createClient();
  if (!db || flushing) return;
  flushing = true;
  try {
    for (;;) {
      const batch = readOutbox().slice(0, BATCH);
      if (!batch.length) return;
      const { error } = await db.from("ui_events").insert(batch.map(toRow));
      if (error) return;
      // Re-read: more may have been queued while this batch was in flight.
      writeOutbox(readOutbox().slice(batch.length));
    }
  } catch {
    // Offline or the backend is down: try again on the next tick.
  } finally {
    flushing = false;
  }
}

/** Starts the periodic and on-hide flushes. Returns a stop function. */
export function startSync(): () => void {
  if (typeof window === "undefined" || !createClient()) return () => {};
  const flush = () => void flushOutbox();
  const onHide = () => document.visibilityState === "hidden" && flush();
  const timer = window.setInterval(flush, FLUSH_MS);
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", flush);
  flush();
  return () => {
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", flush);
  };
}

export type RemoteResult =
  | { status: "ok"; events: UiEvent[]; truncated: boolean }
  | { status: "not-viewer" }
  | { status: "unavailable"; message: string };

/**
 * Everyone's events since `sinceMs`, oldest first, paged past the API's
 * 1,000-row cap. Only analytics viewers may read them.
 */
export async function loadRemoteEvents(sinceMs: number): Promise<RemoteResult> {
  const db = createClient();
  if (!db) return { status: "unavailable", message: "This build has no backend." };
  try {
    const viewer = await db.rpc("is_analytics_viewer");
    if (viewer.error) return { status: "unavailable", message: viewer.error.message };
    if (!viewer.data) return { status: "not-viewer" };
    const rows: UiEventRow[] = [];
    const since = Number.isFinite(sinceMs) ? Math.max(0, Math.floor(sinceMs)) : 0;
    // Newest first, so a cap drops the oldest; flipped at the end.
    for (let from = 0; from < MAX_REMOTE_EVENTS; from += PAGE) {
      const { data, error } = await db
        .from("ui_events")
        .select("t, session, kind, action, label, path, workspace")
        .gte("t", since)
        .order("t", { ascending: false })
        .order("id", { ascending: false })
        .range(from, from + PAGE - 1);
      if (error) return { status: "unavailable", message: error.message };
      rows.push(...((data ?? []) as UiEventRow[]));
      if (!data || data.length < PAGE) return { status: "ok", events: rows.reverse().map(fromRow), truncated: false };
    }
    return { status: "ok", events: rows.reverse().map(fromRow), truncated: true };
  } catch (e) {
    return { status: "unavailable", message: e instanceof Error ? e.message : String(e) };
  }
}
