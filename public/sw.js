// Service worker for iCodeForBananas.
//
// Chrome only offers to install a site that has one of these with a fetch
// handler, so this exists first to make the app installable — and second to
// give a page loaded with no connection something better than the browser's
// dinosaur.
//
// Three things get cached, all scoped so the rest of the site keeps the
// original "network only" behavior:
//   - /_next/static/* — Next names these by content hash, so a cached copy
//     can never go stale; a new build gets new filenames instead of new
//     content at an old one. Kept in their own cache, trimmed to the newest
//     STATIC_MAX entries so old builds' chunks don't pile up forever.
//   - /data/*.csv — the backtester's datasets, several MB each. Served from
//     cache straight away and refreshed in the background, so a repeat run
//     doesn't download them again. Trimmed to DATA_MAX files.
//   - anything under /music/songwriter — network-first, falling back to
//     whatever was last fetched successfully, or to the cache after
//     NAV_TIMEOUT_MS when the network is there but not answering (a
//     venue's wifi). The library also asks this worker to pre-cache every
//     song's editor and preview page ("precache-songs" below), so a song
//     never opened on this device still opens offline. This is what lets a song
//     you've opened before stay reachable with no connection: the page shell
//     comes from here, and IndexedDB (see offlineCache.ts) supplies the song
//     data once the shell boots.
//
// A fifth, for tools that need no server at all (OFFLINE_FIRST): the page
// and every chunk it loads are cached when this worker installs, and the
// page is always answered from that copy, never waiting on the network or
// falling through to the offline page. A fresh copy is fetched behind it
// for the next visit.
//
// A fourth, for speed rather than offline: a page the server marks as the same
// for everyone (prerendered, which is every tool's page and each song's shell)
// is kept in PAGE_CACHE and answered from there on the next visit, with a
// fresh copy fetched behind it for the visit after. The page then opens
// without waiting on the network at all; what is personal on it is read by
// the page itself once it boots. A page rendered per request is never kept.
//
// Bump CACHE whenever this strategy changes, or after a deploy you want
// offline users to pick up right away — activate() drops every other cache,
// same as the plain offline-page version this replaced.
const CACHE = "icfb-shell-v7";
const STATIC_CACHE = "icfb-static-v1";
const DATA_CACHE = "icfb-data-v1";
const PAGE_CACHE = "icfb-pages-v1";
const KEEP = [CACHE, STATIC_CACHE, DATA_CACHE, PAGE_CACHE];
const PAGE_MAX = 80;
// Pre-cached song pages point at their build's chunks, so keep several
// builds' worth: a page whose chunks were trimmed would not boot offline.
const STATIC_MAX = 1500;
const NAV_TIMEOUT_MS = 4000;
const DATA_MAX = 40;
const OFFLINE_URL = "/offline.html";
// Tools that run entirely in the browser, so they always open from cache.
const OFFLINE_FIRST = ["/workout/timer"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
      .then(() => precachePages(OFFLINE_FIRST))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !KEEP.includes(key)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

/** Drops the oldest entries (keys() is in insertion order) past `max`. */
async function trim(cache, max) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - max)).map((key) => cache.delete(key)));
}

/** Hashed and immutable: whatever's cached is correct forever, so check first. */
async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone()).then(() => trim(cache, STATIC_MAX));
  return response;
}

/** The cached copy now if there is one, and a fresh one fetched for next time. */
async function staleWhileRevalidate(event, request) {
  const cache = await caches.open(DATA_CACHE);
  const cached = await cache.match(request);
  const fresh = fetch(request).then(async (response) => {
    if (response.ok) {
      await cache.put(request, response.clone());
      await trim(cache, DATA_MAX);
    }
    return response;
  });
  if (cached) {
    event.waitUntil(fresh.catch(() => {}));
    return cached;
  }
  return fresh;
}

/**
 * Whether a page is the same for every visitor, by the server's own word:
 * Next marks a prerendered page as cacheable by a shared cache, and one
 * rendered for this request as private.
 */
function shareable(response) {
  if (!response || response.status !== 200 || response.redirected) return false;
  if (!(response.headers.get("Content-Type") || "").includes("text/html")) return false;
  const cacheControl = response.headers.get("Cache-Control") || "";
  if (/private|no-store|no-cache/.test(cacheControl)) return false;
  return /s-maxage|public/.test(cacheControl) || response.headers.has("x-nextjs-prerender");
}

/**
 * A prerendered page: the copy from the last visit at once, refreshed behind
 * it. Kept by path alone, since the page is the same whatever its query
 * says. Falls back to the network the first time, and stops keeping a page
 * that has since become per-request.
 */
async function pageFast(event, request) {
  const cache = await caches.open(PAGE_CACHE);
  const key = new URL(request.url).pathname;
  const cached = await cache.match(key);
  const network = fetch(request).then(async (response) => {
    if (shareable(response)) {
      await cache.put(key, response.clone());
      await trim(cache, PAGE_MAX);
    } else if (cached && response.status !== 0 && response.status < 500) {
      await cache.delete(key);
    }
    return response;
  });
  if (cached) {
    event.waitUntil(network.catch(() => {}));
    return cached;
  }
  try {
    return await network;
  } catch {
    return offlinePage();
  }
}

/**
 * The freshest copy whenever there's a connection; whatever was cached last
 * when there isn't, or when the network takes longer than NAV_TIMEOUT_MS
 * (the fetch still finishes and refreshes the cache for next time). A page
 * that was never opened before still falls through to the generic offline
 * page rather than a bare network error.
 *
 * A page load whose cached copy is a prerendered one (the library, a song's
 * editor or preview: the shell is the same for every song, and the song is
 * read from this device first) skips the wait: that copy is the answer, and
 * the fetch only refreshes it. A shared song's page is rendered per request
 * with the song in it, so it always takes the network path.
 */
async function networkFirst(event, request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(request, response.clone()));
    return response;
  });
  if (request.mode === "navigate") {
    const ready = await cache.match(request, { ignoreSearch: true });
    if (shareable(ready)) {
      event.waitUntil(network.catch(() => {}));
      return ready;
    }
  }
  const timeout = new Promise((resolve) => setTimeout(resolve, NAV_TIMEOUT_MS, null));
  try {
    const first = await Promise.race([network, timeout]);
    if (first) return first;
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) {
      event.waitUntil(network.catch(() => {}));
      return cached;
    }
    return await network;
  } catch (err) {
    const cached = await cache.match(request, { ignoreSearch: true });
    if (cached) return cached;
    if (request.mode === "navigate") return offlinePage();
    throw err;
  }
}

/**
 * An OFFLINE_FIRST page: the cached copy whenever there is one, with a fresh
 * copy (and the chunks it loads) fetched behind it for next time. Only a
 * page never cached before waits on the network.
 */
async function offlineFirst(event, request) {
  const path = new URL(request.url).pathname;
  const cached = await caches.open(CACHE).then((cache) => cache.match(path));
  if (cached) {
    event.waitUntil(precachePages([path]));
    return cached;
  }
  try {
    const response = await fetch(request);
    if (response.ok) event.waitUntil(precachePages([path]));
    return response;
  } catch {
    return offlinePage();
  }
}

/**
 * Fetches and caches each page named, and the build files each one loads,
 * so it opens offline. Two at a time.
 */
async function precachePages(urls) {
  const pages = await caches.open(CACHE);
  const statics = await caches.open(STATIC_CACHE);
  const assets = new Set();
  const queue = [...urls];
  const worker = async () => {
    while (queue.length) {
      const url = queue.shift();
      try {
        const response = await fetch(url, { credentials: "same-origin" });
        if (!response.ok) continue;
        const html = await response.clone().text();
        await pages.put(url, response);
        for (const m of html.matchAll(/\/_next\/static\/[^"'\s\\)]+/g)) assets.add(m[0]);
      } catch {
        // Offline or a server error: the next library sync tries again.
      }
    }
  };
  await Promise.all([worker(), worker()]);
  // A page's lazy parts (the preview's sidebar and performance view) are
  // not in its HTML: the chunks it loads name them. So each script is read
  // for the chunks it can load, and those are fetched too. A Set iterates
  // entries added mid-loop, which walks the whole graph once.
  for (const asset of assets) {
    try {
      let response = await statics.match(asset);
      if (!response) {
        response = await fetch(asset);
        if (!response.ok) continue;
        await statics.put(asset, response.clone());
      }
      if (!asset.endsWith(".js")) continue;
      const js = await response.text();
      for (const m of js.matchAll(/static\/chunks\/[\w.-]+\.(?:js|css)/g)) assets.add("/_next/" + m[0]);
    } catch {}
  }
  await trim(statics, STATIC_MAX);
}

self.addEventListener("message", (event) => {
  if (event.data?.type === "precache-songs" && Array.isArray(event.data.urls)) {
    // The library names every song's pages; only songwriter pages are kept.
    const urls = event.data.urls.filter((u) => typeof u === "string" && /^\/music\/songwriter(\/|$)/.test(u));
    event.waitUntil(precachePages(urls));
  }
});

async function offlinePage() {
  const cached = await caches.match(OFFLINE_URL);
  return (
    cached ??
    new Response("You're offline.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    })
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Local development: never serve from cache. `next dev` keeps a chunk's URL
  // across edits, so cache-first would keep handing back the code from before
  // them. (InstallPrompt doesn't register this worker in development at all;
  // this covers one an earlier visit already installed.)
  if (url.hostname === "localhost" || url.hostname === "127.0.0.1") return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (url.pathname.startsWith("/data/") && url.pathname.endsWith(".csv")) {
    event.respondWith(staleWhileRevalidate(event, request));
    return;
  }

  if (url.pathname === "/music/songwriter" || url.pathname.startsWith("/music/songwriter/")) {
    // The router's own data requests (a client-side transition) are not
    // cached: offline they fail, the app falls back to a full navigation,
    // and that is answered from the cache here.
    if (request.headers.get("RSC")) return;
    event.respondWith(networkFirst(event, request));
    return;
  }

  if (request.mode !== "navigate") return;

  if (OFFLINE_FIRST.includes(url.pathname)) {
    event.respondWith(offlineFirst(event, request));
    return;
  }

  event.respondWith(pageFast(event, request));
});
