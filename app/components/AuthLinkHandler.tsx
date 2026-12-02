"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { amplifyBackend, createClient } from "@/utils/supabase/client";
import { usesAmplify } from "@/utils/backend/config";
import { parseAuthLinkHash } from "@/app/lib/authLinkHash";

/**
 * Signs in from a dashboard-sent Supabase link. Those land on the Site URL
 * with the session in the URL fragment, which the app's PKCE client won't
 * read (see authLinkHash.ts). A password-reset link then goes on to
 * /reset-password to pick the new password.
 *
 * On Amplify, an emailed link (sign-up confirmation) returns to the site with
 * a one-time code that the backend client exchanges when it is created, so
 * every page creates it here.
 */
export default function AuthLinkHandler() {
  const router = useRouter();

  // Only the URL the visitor arrived on can carry a link; `router` is stable.
  useEffect(() => {
    if (usesAmplify) {
      amplifyBackend();
      return;
    }
    const link = parseAuthLinkHash(window.location.hash);
    if (link?.kind !== "session") return;
    const supabase = createClient();
    if (!supabase) return;

    // Drop the tokens from the address bar and history before anything else.
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    supabase.auth
      .setSession({ access_token: link.accessToken, refresh_token: link.refreshToken })
      .then(({ error }) => {
        if (error) return;
        if (link.type === "recovery" && window.location.pathname !== "/reset-password") router.replace("/reset-password");
        else router.refresh();
      });
  }, [router]);

  return null;
}
