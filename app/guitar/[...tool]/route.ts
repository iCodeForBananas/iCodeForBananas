import type { NextRequest } from "next/server";

// The guitar tools moved from /guitar/<tool> to /<tool>. This is a route
// rather than a next.config redirect because Amplify serves config redirects
// from the CDN without filling in path parameters: every old link went to the
// literal "/:tool*".
export function GET(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const to = pathname.replace(/^\/guitar/, "");
  // A relative Location: behind the CDN the request's own host is not the
  // public one.
  return new Response(null, { status: 308, headers: { Location: to + search } });
}
