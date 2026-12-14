// The Amplify backend this build talks to. An Amplify deployment injects
// AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_PUBLISHABLE_KEY (next.config.ts
// inlines them for browser code). Unset (local dev without them), sign-in and
// saved data are switched off.
//
// The publishable key only grants `anon` (or the signed-in user's role), so
// it is safe in the browser; row level security protects the data.

export const amplifyBackendUrl = process.env.AMPLIFY_BACKEND_URL ?? "";
export const amplifyPublishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "";

/** True when this build has a backend to talk to. */
export const backendConfigured = Boolean(amplifyBackendUrl && amplifyPublishableKey);

/**
 * localStorage key for the last user this browser was signed in as (see
 * utils/backend/auth.ts). Here, outside the client-only auth module, so the
 * front page's inline redirect can name it too.
 */
export const LAST_USER_KEY = "icfb:last-user";
