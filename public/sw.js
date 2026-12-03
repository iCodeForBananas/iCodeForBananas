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
//   - anything under /songwriter — network-first, falling back to
//     whatever was last fetched successfully, or to the cache after
//     NAV_TIMEOUT_MS when the network is there but not answering (a
//     venue's wifi). The library also asks this worker to pre-cache every
//     song's editor and preview page ("precache-songs" below), so a song
//     never opened on this device still opens offline. This is what lets a song
//     you've opened before stay reachable with no connection: the page shell
//     comes from here, and IndexedDB (see offlineCache.ts) supplies the song
//     data once the shell boots.
//
// Bump CACHE whenever this strategy changes, or after a deploy you want
// offline users to pick up right away — activate() drops every other cache,
// same as the plain offline-page version this replaced.
const CACHE = "icfb-shell-v7";
const STATIC_CACHE = "icfb-static-v1";
const DATA_CACHE = "icfb-data-v1";
const KEEP = [CACHE, STATIC_CACHE, DATA_CACHE];
// Pre-cached song pages point at their build's chunks, so keep several
// builds' worth: a page whose chunks were trimmed would not boot offline.
const STATIC_MAX = 1500;
const NAV_TIMEOUT_MS = 4000;
const DATA_MAX = 40;
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.add(new Request(OFFLINE_URL, { cache: "reload" })))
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
 * The freshest copy whenever there's a connection; whatever was cached last
 * when there isn't, or when the network takes longer than NAV_TIMEOUT_MS
 * (the fetch still finishes and refreshes the cache for next time). A page
 * that was never opened before still falls through to the generic offline
 * page rather than a bare network error.
 */
async function networkFirst(event, request) {
  const cache = await caches.open(CACHE);
  const network = fetch(request).then((response) => {
    if (response.ok) event.waitUntil(cache.put(request, response.clone()));
    return response;
  });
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
 * Fetches and caches each song page the library names, and the build files
 * each one loads, so the whole library opens offline. Two at a time, and
 * only songwriter pages.
 */
async function precacheSongs(urls) {
  const pages = await caches.open(CACHE);
  const statics = await caches.open(STATIC_CACHE);
  const assets = new Set();
  const queue = urls.filter((u) => typeof u === "string" && /^\/songwriter(\/|$)/.test(u));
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
    event.waitUntil(precacheSongs(event.data.urls));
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

  if (url.pathname === "/songwriter" || url.pathname.startsWith("/songwriter/")) {
    // The router's own data requests (a client-side transition) are not
    // cached: offline they fail, the app falls back to a full navigation,
    // and that is answered from the cache here.
    if (request.headers.get("RSC")) return;
    event.respondWith(networkFirst(event, request));
    return;
  }

  if (request.mode !== "navigate") return;

  event.respondWith(fetch(request).catch(offlinePage));
});
