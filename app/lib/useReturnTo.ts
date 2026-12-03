"use client";

import { useSyncExternalStore } from "react";

const noSubscribe = () => () => {};

/**
 * The `?returnTo=` path, when it is a same-site path. Read from the address
 * bar rather than useSearchParams so the sign-in pages can be static: with
 * useSearchParams the form would wait behind a Suspense boundary instead of
 * being in the prerendered page. The server snapshot is empty, so the first
 * render matches the static HTML and the value arrives right after.
 */
export function useReturnTo(): string | null {
  const search = useSyncExternalStore(noSubscribe, () => window.location.search, () => "");
  const value = new URLSearchParams(search).get("returnTo");
  return value && value.startsWith("/") && !value.startsWith("//") ? value : null;
}
