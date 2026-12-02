import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";

// Landing point for the links the app sends (sign-up confirmation, password
// reset): trade the one-time code for a session cookie, then send the user on.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/workout-tracker";

  // Supabase only: Amplify's links return to the page itself and the browser
  // client exchanges their code (AuthLinkHandler).
  if (code && process.env.NEXT_PUBLIC_SUPABASE_URL) {
    const supabase = createClient(await cookies());
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }

  // A dead reset link goes back to the reset page, which says so and offers a new one.
  if (next === "/reset-password") return NextResponse.redirect(`${origin}/reset-password?expired`);
  return NextResponse.redirect(`${origin}/login`);
}
