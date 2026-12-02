import { cookies } from "next/headers";
import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAuth } from "@aws-amplifygen3/auth-js/server";
import { createClient as createSupabaseServerClient } from "@/utils/supabase/server";
import { amplifyBackendUrl, amplifyPublishableKey, usesAmplify } from "@/utils/backend/config";

type DataClient = ReturnType<typeof createSupabaseServerClient>;

/**
 * The incoming request's signed-in user and a data client acting as them, so
 * row level security applies. On Amplify the browser keeps the session in a
 * cookie on this site (`sessionStore: 'cookie'`), which createServerAuth reads.
 */
export async function getRequestUser(): Promise<{ client: DataClient; user: { id: string } | null }> {
  const cookieStore = await cookies();
  if (usesAmplify) {
    const auth = createServerAuth({
      baseUrl: `${amplifyBackendUrl}/auth`,
      publishableKey: amplifyPublishableKey,
      cookies: cookieStore,
    });
    const { data } = await auth.getSession();
    const session = data?.session ?? null;
    const client = createAmplifyClient(
      amplifyBackendUrl,
      amplifyPublishableKey,
      session ? { webTokenProvider: () => session.access_token } : undefined,
    );
    return { client: client as unknown as DataClient, user: session?.user ? { id: session.user.id } : null };
  }
  const client = createSupabaseServerClient(cookieStore);
  const { data } = await client.auth.getUser();
  return { client, user: data.user ? { id: data.user.id } : null };
}
