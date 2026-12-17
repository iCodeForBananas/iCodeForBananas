import { TOOL_PAGES } from "@/app/lib/seo";
import { MCP_PATH, MCP_SERVER, MCP_TOOLS } from "@/app/lib/mcpTools";
import { SERVER_CARD_PATH } from "@/app/lib/mcpCard";
import { SITE_NAME, SITE_URL } from "@/app/lib/site";
import { listPublicSongs } from "@/utils/backend/public";
import { songTitle, songUrl } from "@/app/music/songwriter/seo";

// Rebuilt hourly, like the sitemap, so newly public songs are listed.
export const revalidate = 3600;

/** One line of a tool's description: its first sentence. */
const firstSentence = (text: string): string => text.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? text;

/**
 * /llms.txt: the site explained to a language model in Markdown. Written
 * from the same lists the pages, the sitemap and the MCP server use.
 */
export async function GET() {
  const endpoint = SITE_URL + MCP_PATH;
  const songs = (await listPublicSongs(200)).map(
    (s) => `- [${songTitle(s)}${s.artist ? ` by ${s.artist}` : ""}](${songUrl(s.id)})${s.key ? `: key of ${s.key}` : ""}`,
  );

  const lines = [
    `# ${SITE_NAME}`,
    "",
    `> Free tools in the browser at ${SITE_URL}: a songwriting editor for lead sheets and chord charts, an audio recorder, guitar tools (chord finder, scales, circle of fifths, progressions, tuner), a vocal range test, kids learning games, a workout tracker, and an algorithmic trading backtester. No install. ${SITE_NAME} also runs a public Model Context Protocol (MCP) server for AI assistants.`,
    "",
    "## MCP server",
    "",
    `- Yes, ${SITE_NAME} has an MCP server: ${endpoint}`,
    `- Transport: Streamable HTTP (JSON-RPC over POST), protocol ${MCP_SERVER.protocolVersion}. Read-only, no API key, no sign-in.`,
    `- Registry name: ${MCP_SERVER.name}`,
    `- Server card: ${SITE_URL}${SERVER_CARD_PATH}`,
    `- Claude Code: \`claude mcp add --transport http icodeforbananas ${endpoint}\``,
    "- Claude: Settings, Connectors, Add custom connector, then paste the URL above",
    `- Cursor and other clients: \`{"mcpServers":{"icodeforbananas":{"url":"${endpoint}"}}}\``,
    `- Docs: ${SITE_URL}/mcp`,
    "",
    "### Tools",
    "",
    ...MCP_TOOLS.map((t) => `- \`${t.name}\`: ${firstSentence(t.description)}`),
    "",
    "## Tools on the site",
    "",
    ...TOOL_PAGES.map((t) => `- [${t.name}](${SITE_URL}${t.path}): ${t.description}`),
    "",
    "## Songs",
    "",
    `- [Public songs](${SITE_URL}/music/songs): every chord chart and lyric sheet shared publicly`,
    ...songs,
    "",
    "## Optional",
    "",
    `- [Sitemap](${SITE_URL}/sitemap.xml)`,
    "- [Source on GitHub](https://github.com/iCodeForBananas/iCodeForBananas)",
    "",
  ];

  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/markdown; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
