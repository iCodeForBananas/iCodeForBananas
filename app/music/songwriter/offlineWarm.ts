/**
 * Makes the whole library openable offline, not just the songs this device
 * has already opened. The song data is in IndexedDB after every sync
 * (offlineCache.ts); what is missing on a fresh device is each song's page
 * shell and the code it loads, which the service worker only keeps once it
 * has served them. So after a sync this hands the worker every song's editor
 * and preview URL to fetch and keep (public/sw.js, "precache-songs"); the
 * worker follows each page's scripts to the on-demand parts they load.
 *
 * Throttled: a full pass at most every REFRESH_MS (which also picks up a new
 * deploy's files), and in between only songs that are new since.
 */
const KEY = "icfb:offline-warm";
const REFRESH_MS = 6 * 60 * 60 * 1000;

interface WarmState {
  at: number;
  ids: string[];
}

function read(): WarmState {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "null") as WarmState | null;
    if (parsed && typeof parsed.at === "number" && Array.isArray(parsed.ids)) return parsed;
  } catch {}
  return { at: 0, ids: [] };
}

export function warmOfflineLibrary(ids: string[]): void {
  if (typeof navigator === "undefined" || !navigator.onLine) return;
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return;

  const state = read();
  const fresh = Date.now() - state.at < REFRESH_MS;
  const known = new Set(state.ids);
  const want = fresh ? ids.filter((id) => !known.has(id)) : ids;
  if (want.length === 0) return;

  const urls = ["/music/songwriter", ...want.flatMap((id) => [`/music/songwriter/${id}/edit`, `/music/songwriter/${id}/preview`])];
  // After the page has settled, so this never competes with what is on screen.
  setTimeout(() => worker.postMessage({ type: "precache-songs", urls }), 3000);

  try {
    localStorage.setItem(KEY, JSON.stringify(fresh ? { at: state.at, ids: [...known, ...want] } : { at: Date.now(), ids }));
  } catch {}
}
