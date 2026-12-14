"use client";

import { useLayoutEffect } from "react";
import { useRouter } from "next/navigation";
import { rememberedUser } from "@/utils/backend/auth";
import { backendConfigured } from "@/utils/backend/config";
import { AFTER_SIGN_IN } from "@/app/lib/useReturnTo";

/**
 * Signed-in visitors skip the front page and go straight to their songs. A
 * fresh load is sent on by the inline script in page.tsx before anything
 * paints; this covers arriving here inside the app (the logo, back button).
 */
export default function HomeRedirect() {
  const router = useRouter();
  useLayoutEffect(() => {
    if (backendConfigured && rememberedUser()) router.replace(AFTER_SIGN_IN);
  }, [router]);
  return null;
}
