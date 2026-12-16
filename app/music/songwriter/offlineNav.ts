import type { useRouter } from "next/navigation";
import { PrefetchKind } from "next/dist/client/components/router-reducer/router-reducer-types";

/**
 * A client-side transition fetches the next route's payload over the
 * network; with none available that fetch just fails. A full navigation to
 * the same URL instead hits the service worker, which — for anything under
 * /music/songwriter — serves whatever it cached the last time that exact
 * page loaded successfully (see public/sw.js). So offline, `goTo` trades the
 * faster client transition for the one that actually has a chance of
 * working; online, it's the normal push.
 */
export function goTo(router: ReturnType<typeof useRouter>, href: string): void {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    window.location.href = href;
    return;
  }
  router.push(href);
}

/**
 * Fetches a song's editor and preview pages ahead of a tap. A plain
 * prefetch of a dynamic route only brings its loading screen, so the tap
 * still waits a server round trip behind "Loading..."; a full prefetch
 * brings the page itself, and the tap opens it at once (the song comes from
 * the device's cache; see the editor's loadSheet). Online only: offline,
 * goTo's full navigation is served by the service worker instead.
 */
export function warmSong(router: ReturnType<typeof useRouter>, id: string): void {
  if (typeof navigator !== "undefined" && !navigator.onLine) return;
  router.prefetch(`/music/songwriter/${id}/edit`, { kind: PrefetchKind.FULL });
  router.prefetch(`/music/songwriter/${id}/preview`, { kind: PrefetchKind.FULL });
}
