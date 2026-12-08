import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/site";

// Served at /robots.txt. Pages are open; the API routes are not content.
// Account pages and private editors are kept out with noindex in their own
// metadata rather than here, since a disallowed page can't show its noindex.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/"] },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
