"use client";

import { useLayoutEffect } from "react";
import { useRouter } from "next/navigation";
import { rememberedUser } from "@/utils/backend/auth";
import { backendConfigured } from "@/utils/backend/config";

/**
 * Signed-in visitors skip a front page and go straight to `to`. A fresh load
 * is sent on by SignedInRedirect's inline script before anything paints; this
 * covers arriving here inside the app (the logo, back button).
 */
export default function HomeRedirect({ to }: { to: string }) {
  const router = useRouter();
  useLayoutEffect(() => {
    if (backendConfigured && rememberedUser()) router.replace(to);
  }, [router, to]);
  return null;
}
