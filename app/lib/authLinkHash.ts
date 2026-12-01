/**
 * What an email link from Supabase left in the URL fragment.
 *
 * Links the app sends itself (sign-up, password reset) use PKCE and come back
 * through /auth/callback as `?code=`. Links sent from the Supabase dashboard
 * (magic links, password resets) use the implicit flow and put the session in
 * the fragment instead: `#access_token=…&refresh_token=…&type=recovery`. The
 * app's PKCE client refuses those, so they are read here and handed to
 * `setSession` by hand. A dead link leaves `#error=…&error_code=otp_expired`.
 */
export type AuthLinkHash =
  | { kind: "session"; accessToken: string; refreshToken: string; type: string | null }
  | { kind: "error"; code: string; description: string };

export function parseAuthLinkHash(hash: string): AuthLinkHash | null {
  const params = new URLSearchParams(hash.startsWith("#") ? hash.slice(1) : hash);

  const accessToken = params.get("access_token");
  const refreshToken = params.get("refresh_token");
  if (accessToken && refreshToken) {
    return { kind: "session", accessToken, refreshToken, type: params.get("type") };
  }

  const code = params.get("error_code") ?? params.get("error");
  if (code) {
    return { kind: "error", code, description: params.get("error_description") ?? "" };
  }

  return null;
}
