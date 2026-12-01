import { createClient as createBackendClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import type { User } from "@aws-amplifygen3/auth-js";
import type { cookies } from "next/headers";

type CookieStore = Awaited<ReturnType<typeof cookies>>;
export type BackendClient = ReturnType<typeof createBackendClient>;

/** True when this deployment has an Amplify backend to talk to. */
export function backendConfigured(): boolean {
  return !!process.env.AMPLIFY_BACKEND_URL && !!process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;
}

/**
 * The request's signed-in user, and a data client that acts as that user (so
 * row level security applies exactly as in the browser), from the session
 * cookie the browser client keeps (`sessionStore: 'cookie'` in
 * utils/backend/client.ts). Signed out, `user` is null and `backend` is `anon`.
 *
 * A server component can't write cookies, so a session the backend extends
 * during this read is persisted on the browser's next request instead; the
 * browser client also renews it on its own.
 */
export async function getServerBackend(
  cookieStore: CookieStore
): Promise<{ backend: BackendClient; user: User | null }> {
  const url = process.env.AMPLIFY_BACKEND_URL!;
  const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY!;

  const auth = createServerAuth({
    baseUrl: `${url}/auth`,
    publishableKey,
    cookies: cookieStore,
    setCookies: (toSet) => {
      try {
        for (const c of toSet) cookieStore.set(c.name, c.value, c.options);
      } catch {
        // Called from a server component, which can't set cookies: fine, see above.
      }
    },
  });

  const { data } = await auth.getSession();
  const session = data.session;
  if (!session) return { backend: createBackendClient(url, publishableKey), user: null };

  const backend = createBackendClient(url, publishableKey, {
    webTokenProvider: () => session.access_token,
  });
  return { backend, user: session.user };
}
