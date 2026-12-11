"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { backendConfigured } from "@/utils/backend/config";
import { outbox, tracker } from "../_lib/tracker";

/**
 * Connects the tracker to Next.js: starts it once (clicks on every
 * data-track control, and every data-track-view section as it comes on
 * screen), records a page view per route change, and keeps the outbox
 * flushing to the backend. Mounted once in the root layout.
 */
export default function ClickTracker() {
  const pathname = usePathname();

  useEffect(() => {
    const stopTracker = tracker.start();
    const stopSync = backendConfigured ? outbox.start() : () => {};
    return () => {
      stopTracker();
      stopSync();
    };
  }, []);

  useEffect(() => {
    tracker.page(pathname);
  }, [pathname]);

  return null;
}
