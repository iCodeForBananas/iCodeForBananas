import { cookies } from "next/headers";
import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { amplifyBackendUrl, amplifyPublishableKey } from "@/utils/backend/config";
import type { DataClient } from "@/utils/backend/client";

/**
 * The incoming request's signed-in user and a data client acting as them, so
 * row level security applies. The browser keeps the session in a cookie on
 * this site (`sessionStore: 'cookie'`), which createServerAuth reads.
 */
export async function getRequestUser(): Promise<{ client: DataClient; user: { id: string } | null }> {
  const auth = createServerAuth({
    baseUrl: `${amplifyBackendUrl}/auth`,
    publishableKey: amplifyPublishableKey,
    cookies: await cookies(),
  });
  const { data } = await auth.getSession();
  const session = data?.session ?? null;
  const client = createAmplifyClient(
    amplifyBackendUrl,
    amplifyPublishableKey,
    session ? { webTokenProvider: () => session.access_token } : undefined,
  );
  return { client, user: session?.user ? { id: session.user.id } : null };
}
