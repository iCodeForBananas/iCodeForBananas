import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { aiCatalog, serverCard } from "./mcpCard";
import { MCP_SERVER } from "./mcpTools";

describe("MCP server card", () => {
  const card = serverCard();

  it("meets the card schema's limits", () => {
    expect(card.name).toMatch(/^[a-zA-Z0-9.-]+\/[a-zA-Z0-9._-]+$/);
    expect(card.description.length).toBeLessThanOrEqual(100);
    expect(card.title.length).toBeLessThanOrEqual(100);
    expect(card.remotes[0]).toMatchObject({ type: "streamable-http", url: "https://www.icodeforbananas.com/api/mcp" });
  });

  it("is what the catalog points at", () => {
    expect(aiCatalog().entries[0].url).toBe("https://www.icodeforbananas.com/api/mcp/server-card");
  });

  // server.json is what `mcp-publisher publish` sends to the MCP Registry.
  it("matches server.json", () => {
    const published = JSON.parse(readFileSync(join(process.cwd(), "server.json"), "utf8"));
    expect(published).toMatchObject({
      name: MCP_SERVER.name,
      title: MCP_SERVER.title,
      version: MCP_SERVER.version,
      description: MCP_SERVER.description,
      remotes: [{ type: "streamable-http", url: card.remotes[0].url }],
    });
  });
});
