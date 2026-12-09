import { MCP_PATH, MCP_SERVER } from "./mcpTools";
import { SITE_URL } from "./site";

/**
 * The MCP Server Card (SEP-2127): public metadata a client or a directory can
 * read without connecting. Served at <endpoint>/server-card, the location the
 * extension recommends, and linked from /.well-known/ai-catalog.json.
 */
export const SERVER_CARD_PATH = `${MCP_PATH}/server-card`;
export const SERVER_CARD_TYPE = "application/mcp-server-card+json";

export function serverCard() {
  return {
    $schema: "https://static.modelcontextprotocol.io/schemas/v1/server-card.schema.json",
    name: MCP_SERVER.name,
    title: MCP_SERVER.title,
    version: MCP_SERVER.version,
    description: MCP_SERVER.description,
    websiteUrl: `${SITE_URL}/mcp`,
    repository: { source: "github", url: "https://github.com/iCodeForBananas/iCodeForBananas" },
    icons: [
      { src: `${SITE_URL}/icons/icon-192.png`, mimeType: "image/png", sizes: ["192x192"] },
      { src: `${SITE_URL}/icons/icon-512.png`, mimeType: "image/png", sizes: ["512x512"] },
    ],
    remotes: [
      {
        type: "streamable-http",
        url: SITE_URL + MCP_PATH,
        supportedProtocolVersions: [MCP_SERVER.protocolVersion],
      },
    ],
  };
}

/** The AI Catalog at /.well-known/ai-catalog.json: where a crawler looks first, pointing at the card. */
export function aiCatalog() {
  return {
    specVersion: "1.0",
    entries: [
      {
        identifier: "urn:air:icodeforbananas.com:mcp:icodeforbananas",
        type: SERVER_CARD_TYPE,
        url: SITE_URL + SERVER_CARD_PATH,
      },
    ],
  };
}
