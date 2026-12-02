import { createServerClient } from "@supabase/ssr";
import { type NextRequest, NextResponse } from "next/server";
import { usesAmplify } from "@/utils/backend/config";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  // Amplify: the browser client keeps its session cookie current itself
  // (sessionStore: 'cookie'), and the AWS SDK behind createServerAuth can't
  // run in Edge middleware, so there is nothing to refresh here.
  if (usesAmplify) return supabaseResponse;

  if (!supabaseUrl || !supabaseKey) return supabaseResponse;

  const supabase = createServerClient(
    supabaseUrl,
    supabaseKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    },
  );

  // getClaims verifies the JWT locally against the project's cached signing
  // keys, refreshing the session only when it has expired; getUser asked the
  // Auth server on every request.
  await supabase.auth.getClaims();

  return supabaseResponse;
}
