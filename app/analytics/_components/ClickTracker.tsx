"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { actionOf, INTERACTIVE_SELECTOR, labelOf, recordEvent } from "../_lib/clickTracking";
import { startSync } from "../_lib/remote";
import { LINKS } from "@/app/components/Header";

/** The Analytics workspace doesn't record itself, so its own clicks don't swamp the funnel. */
const IGNORED = /^\/analytics(\/|$)/;

export function workspaceOf(pathname: string): string {
  if (pathname === "/") return "Home";
  return LINKS.find((l) => pathname === l.href || pathname.startsWith(`${l.href}/`))?.mode ?? "Other";
}

/**
 * Feeds the Analytics workspace: a page view on every route change and a
 * click for every press on a tagged or interactive control, recorded on this
 * device. Mounted once in the root layout.
 */
export default function ClickTracker() {
  const pathname = usePathname();

  // Sends queued events to the backend in batches.
  useEffect(() => startSync(), []);

  useEffect(() => {
    if (IGNORED.test(pathname)) return;
    recordEvent({ t: Date.now(), kind: "view", action: "page", label: pathname, path: pathname, workspace: workspaceOf(pathname) });
  }, [pathname]);

  useEffect(() => {
    // Capture phase, so a handler that stops propagation still gets counted.
    const onClick = (e: MouseEvent) => {
      const path = window.location.pathname;
      if (IGNORED.test(path)) return;
      const target = e.target instanceof Element ? e.target : null;
      const el = target?.closest(INTERACTIVE_SELECTOR);
      if (!el) return;
      const label = labelOf(el);
      recordEvent({ t: Date.now(), kind: "click", action: actionOf(el, label), label, path, workspace: workspaceOf(path) });
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}
