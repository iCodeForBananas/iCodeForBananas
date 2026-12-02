"use client";

import { useEffect } from "react";
import { backendConfigured } from "@/utils/backend/config";

/**
 * An emailed link (sign-up confirmation) returns to the site with a one-time
 * code that the backend client exchanges when it is created, so a page that
 * arrives with a query string creates it here. Every other visit leaves the
 * SDK unloaded until something asks for it.
 */
export default function AuthLinkHandler() {
  useEffect(() => {
    if (!backendConfigured || !window.location.search) return;
    void import("@/utils/backend/client").then(({ createClient }) => createClient());
  }, []);

  return null;
}
