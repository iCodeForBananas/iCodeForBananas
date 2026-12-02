import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { amplifyBackendUrl, amplifyPublishableKey, backendConfigured } from "@/utils/backend/config";

export type DataClient = ReturnType<typeof createAmplifyClient>;

let backend: DataClient | null = null;

/**
 * The Amplify backend client: `.from()` and `.rpc()` for data, `.auth` for
 * the session. One per tab so every caller shares its session.
 * `sessionStore: 'cookie'` keeps the session where server code
 * (createServerAuth) can read it. Null when this build has no backend.
 */
export const createClient = (): DataClient | null => {
  if (!backendConfigured || typeof window === "undefined") return null;
  backend ??= createAmplifyClient(amplifyBackendUrl, amplifyPublishableKey, { auth: { sessionStore: "cookie" } });
  return backend;
};
