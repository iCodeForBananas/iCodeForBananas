import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { amplifyBackendUrl, amplifyPublishableKey, supabaseKey, supabaseUrl, usesAmplify } from "@/utils/backend/config";

type DataClient = SupabaseClient;

let amplify: ReturnType<typeof createAmplifyClient> | null = null;

/**
 * The Amplify backend client, one per tab so every caller shares its session.
 * `sessionStore: 'cookie'` keeps the session where server code
 * (createServerAuth) can read it. Null when this build is not on Amplify.
 */
export const amplifyBackend = () => {
  if (!usesAmplify || typeof window === "undefined") return null;
  amplify ??= createAmplifyClient(amplifyBackendUrl, amplifyPublishableKey, { auth: { sessionStore: "cookie" } });
  return amplify;
};

/**
 * The data client: `.from()` and `.rpc()`. On Amplify this is its
 * PostgREST-compatible Data API, typed as the Supabase client the callers
 * were written against. Its `.auth` is NOT Supabase's: sign-in and session
 * calls go through utils/backend/auth.ts.
 */
export const createClient = (): DataClient | null => {
  if (usesAmplify) return amplifyBackend() as unknown as DataClient | null;
  if (!supabaseUrl || !supabaseKey) return null;
  return createBrowserClient(supabaseUrl, supabaseKey);
};
