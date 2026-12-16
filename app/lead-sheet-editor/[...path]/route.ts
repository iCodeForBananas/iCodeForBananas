import type { NextRequest } from "next/server";

// The lead sheet editor became Songwriter; keep shared song links working.
// A route rather than a next.config redirect because Amplify serves config
// redirects from the CDN without filling in path parameters: every old link
// went to the literal "/music/songwriter/:path*".
export function GET(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const to = pathname.replace(/^\/lead-sheet-editor/, "/music/songwriter");
  // A relative Location: behind the CDN the request's own host is not the
  // public one.
  return new Response(null, { status: 308, headers: { Location: to + search } });
}
