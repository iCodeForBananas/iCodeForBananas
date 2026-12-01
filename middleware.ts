import { type NextRequest } from "next/server";
import { updateSession } from "@/utils/supabase/middleware";

export async function middleware(request: NextRequest) {
  return await updateSession(request);
}

/**
 * Only the routes that read the session on the server. Every other page talks
 * to Supabase from the browser, whose client refreshes its own session, so
 * sending them through here only cost a server round trip per navigation and
 * kept static pages from being served straight from the CDN.
 */
export const config = {
  matcher: ["/auth/:path*", "/api/strategy-deployments/:path*", "/trading-leaderboard/:path*"],
};
