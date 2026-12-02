// Which backend this build talks to. An Amplify deployment injects
// AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY (next.config.ts
// inlines them for browser code); anywhere else (Vercel, local dev) they are
// unset and the app keeps using Supabase.
//
// The publishable key only grants `anon` (or the signed-in user's role), so
// it is safe in the browser; row level security protects the data.

export const amplifyBackendUrl = process.env.AMPLIFY_BACKEND_URL ?? "";
export const amplifyPublishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "";
export const usesAmplify = Boolean(amplifyBackendUrl && amplifyPublishableKey);

export const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";

/** True when either backend is configured for this build. */
export const backendConfigured = usesAmplify || Boolean(supabaseUrl && supabaseKey);
