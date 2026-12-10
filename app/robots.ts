import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/site";

// The crawlers behind AI search and assistants. `*` already lets them in;
// naming them says so on purpose, so a later rule for `*` can't shut them out
// by accident, and anyone auditing the file sees the site wants to be cited.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "CCBot",
  "Amazonbot",
  "DuckAssistBot",
  "MistralAI-User",
];

// The API is not content, apart from the MCP server's public card.
const RULES = { allow: ["/", "/api/mcp/server-card"], disallow: ["/api/"] };

// Served at /robots.txt. Account pages and private editors are kept out with
// noindex in their own metadata rather than here, since a disallowed page
// can't show its noindex.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: "*", ...RULES },
      { userAgent: AI_CRAWLERS, ...RULES },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
