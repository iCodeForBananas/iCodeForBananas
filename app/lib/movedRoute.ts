import type { NextRequest } from "next/server";

/**
 * Each tool moved under its workspace (/songwriter to /music/songwriter, and
 * so on) so every workspace can be installed as its own app. The old paths
 * answer with a permanent redirect to the same place under the new prefix,
 * query included, so bookmarks and shared song links keep working.
 *
 * A route rather than a next.config redirect because Amplify serves config
 * redirects from the CDN without filling in path parameters.
 */
export function movedTo(workspace: string) {
  return function GET(request: NextRequest) {
    const { pathname, search } = request.nextUrl;
    // A relative Location: behind the CDN the request's own host is not the public one.
    return new Response(null, { status: 308, headers: { Location: `/${workspace}${pathname}${search}` } });
  };
}
