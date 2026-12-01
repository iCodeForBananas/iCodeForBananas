import { NextResponse, type NextRequest } from "next/server";

// Supabase's sign-up confirmation emails linked here with a one-time code to
// trade for a session. Amplify's confirmation links open the page itself and
// the browser client finishes the sign-in, so this only forwards an old link
// to where it was headed.
export function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const nextParam = searchParams.get("next");
  const next = nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//") ? nextParam : "/login";
  return NextResponse.redirect(`${origin}${next}`);
}
