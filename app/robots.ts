import type { MetadataRoute } from "next";

// Served at /robots.txt. Without it, crawlers got the 404 page (22 KB of
// HTML) on every visit. Pages are open; the API routes are not content.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: "https://www.icodeforbananas.com/sitemap.xml",
  };
}
