/**
 * This app's tracker: the ui-tracker library (packages/ui-tracker) set up
 * with the header's workspaces, the Analytics view left out, and an outbox
 * that batches events into the backend's ui_events table. Everything
 * app-specific about tracking is here; the library knows none of it.
 */
import { createOutbox, createTracker, DEFAULTS } from "@/packages/ui-tracker/src";
import { LINKS } from "@/app/components/Header";
import { backendConfigured } from "@/utils/backend/config";
import { sendBatch } from "./remote";

/** The Analytics workspace doesn't record itself, so its own clicks don't swamp the funnel. */
const IGNORED = /^\/analytics(\/|$)/;

/** The header workspace a path belongs to, "Home" for the front page, else "Other". */
export function workspaceOf(pathname: string): string {
  if (pathname === "/") return "Home";
  return LINKS.find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))?.mode ?? "Other";
}

/** Batches events to ui_events; kept apart from the device's own copy. */
export const outbox = createOutbox({ key: "ui-events-outbox-v1", send: sendBatch });

export const tracker = createTracker({
  context: workspaceOf,
  ignore: (path) => IGNORED.test(path),
  transports: backendConfigured ? [outbox.transport] : [],
});

/** Where the tracker keeps this device's events, for listening to other tabs. */
export const EVENTS_KEY = DEFAULTS.storageKey;
