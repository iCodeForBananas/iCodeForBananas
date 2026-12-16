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

/** Where signing in lands when nothing asked to come back somewhere. */
export const AFTER_SIGN_IN = "/music/songwriter";

/** A sign-in or sign-up page that comes back to `here` afterwards. */
export function authHref(page: "/login" | "/register", here: string | null | undefined): string {
  if (!here || !here.startsWith("/") || here.startsWith("//") || here === "/" ) return page;
  // The sign-in pages themselves are never somewhere to come back to.
  if (/^\/(login|register|reset-password)(\/|\?|$)/.test(here)) return page;
  return `${page}?returnTo=${encodeURIComponent(here)}`;
}
