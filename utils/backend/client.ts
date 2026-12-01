import { createClient as createBackendClient } from "@aws-amplifygen3/backend-client-js";

// Inlined at build time by next.config.ts `env`: Amplify sets both on every
// deployment and `aws amplifygen3 local run` sets them for the dev server.
// Both are safe in browser code: the key only grants `anon` (or the signed-in
// user's role), and row level security decides what either may touch.
const backendUrl = process.env.AMPLIFY_BACKEND_URL;
const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY;

export type BackendClient = ReturnType<typeof createBackendClient>;

let client: BackendClient | null = null;

/**
 * The app's one browser client for the Amplify backend: data (`from`, `rpc`)
 * and sign-in (`auth`). Null when the build has no backend configured, as the
 * Supabase client was, so pages degrade to their signed-out state.
 *
 * `sessionStore: 'cookie'` keeps the session in a first-party cookie, which is
 * what lets server code (route handlers, server components) see the signed-in
 * user through `createServerAuth`.
 */
export function createClient(): BackendClient | null {
  if (!backendUrl || !publishableKey) return null;
  if (typeof window === "undefined") {
    // Server render: a fresh, sessionless client each time. Browser code only.
    return createBackendClient(backendUrl, publishableKey);
  }
  client ??= createBackendClient(backendUrl, publishableKey, { auth: { sessionStore: "cookie" } });
  return client;
}
