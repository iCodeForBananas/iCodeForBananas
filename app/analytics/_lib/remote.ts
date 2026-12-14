/**
 * The backend side of tracking: rows for the ui_events table
 * (migrations/20261211000000_ui_events.sql), the sender the tracker's outbox
 * batches through (see tracker.ts), and reading everyone's events back for
 * the Analytics view. Without a configured backend all of it is a no-op.
 */

import type { UiEvent } from "./journey";

/**
 * The backend SDK, loaded on first send rather than with the page: the
 * tracker runs on every route, so a static import would put the whole SDK
 * in every page's first load.
 */
const backend = async () => {
  const { createClient } = await import("@/utils/backend/client");
  return createClient();
};

/** How many rows the view reads at most, newest kept. */
export const MAX_REMOTE_EVENTS = 50_000;
const PAGE = 1000;

/** How a section view is stored, since the table only takes click and view. */
export const SECTION_PREFIX = "section:";

/** A row as the table takes it: the recorded fields, nothing the server sets. */
export interface UiEventRow {
  t: number;
  session: string;
  kind: "click" | "view";
  action: string;
  label: string;
  path: string;
  workspace: string;
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n) : s);

/** Trims each field to the table's length checks, so one long label can't fail a batch. */
export function toRow(e: UiEvent): UiEventRow {
  // The table's kind check predates section views; they travel as views
  // whose action carries a prefix, and fromRow turns them back.
  const section = e.kind === "section";
  return {
    t: Math.round(e.t),
    session: clip(e.session, 100),
    kind: e.kind === "click" ? "click" : "view",
    action: clip(section ? `${SECTION_PREFIX}${e.action}` : e.action, 200),
    label: clip(e.label ?? "", 200),
    path: clip(e.path, 500),
    workspace: clip(e.workspace, 40),
  };
}

export function fromRow(r: UiEventRow): UiEvent {
  const section = r.kind === "view" && r.action.startsWith(SECTION_PREFIX);
  return {
    t: Number(r.t),
    session: r.session,
    kind: section ? "section" : r.kind,
    action: section ? r.action.slice(SECTION_PREFIX.length) : r.action,
    label: r.label,
    path: r.path,
    workspace: r.workspace,
  };
}

/**
 * The outbox's sender: one batch into ui_events. True when the backend took
 * it; anything else leaves the batch queued for the next try.
 */
export async function sendBatch(batch: UiEvent[]): Promise<boolean> {
  const db = await backend();
  if (!db) return false;
  const { error } = await db.from("ui_events").insert(batch.map(toRow));
  return !error;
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
  try {
    const db = await backend();
    if (!db) return { status: "unavailable", message: "This build has no backend." };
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
