import type { Metadata } from "next";
import Link from "next/link";
import { MCP_PATH, MCP_SERVER, MCP_TOOLS } from "@/app/lib/mcpTools";
import { SERVER_CARD_PATH } from "@/app/lib/mcpCard";
import { pageMetadata } from "@/app/lib/seo";
import { SITE_NAME, SITE_URL } from "@/app/lib/site";
import { jsonLdString } from "@/app/music/songwriter/seo";

const ENDPOINT = SITE_URL + MCP_PATH;
const TITLE = `${SITE_NAME} MCP Server`;
const DESCRIPTION =
  `Yes, ${SITE_NAME} has a Model Context Protocol (MCP) server. Connect Claude, Claude Code, Cursor or any MCP client ` +
  `to ${ENDPOINT} to read public songs with chords and lyrics, workout logs and live trading strategy stats. No API key needed.`;

export const metadata: Metadata = {
  ...pageMetadata({
    path: "/mcp",
    title: TITLE,
    description: DESCRIPTION,
    keywords: ["MCP server", "Model Context Protocol", "iCodeForBananas MCP", "Claude connector", "AI tools", "songs API"],
  }),
  title: { absolute: TITLE },
};

const CLAUDE_CODE = `claude mcp add --transport http icodeforbananas ${ENDPOINT}`;
const JSON_CONFIG = JSON.stringify({ mcpServers: { icodeforbananas: { url: ENDPOINT } } }, null, 2);

type Param = { type?: string; description?: string };

function Code({ children }: { children: string }) {
  return (
    <pre className='overflow-x-auto rounded-md bg-surface-sunken p-3 text-13 font-mono text-ink-primary'>
      <code>{children}</code>
    </pre>
  );
}

/**
 * Says, in plain HTML a crawler or an AI assistant can read, that the site has
 * an MCP server, where it is, what it offers and how to connect.
 */
export default function McpPage() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebAPI",
      name: TITLE,
      description: DESCRIPTION,
      url: SITE_URL + "/mcp",
      documentation: SITE_URL + "/mcp",
      termsOfService: SITE_URL + "/mcp",
      provider: { "@type": "Organization", name: SITE_NAME, url: SITE_URL },
      potentialAction: { "@type": "ConsumeAction", target: ENDPOINT },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: `Does ${SITE_NAME} have an MCP server?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `Yes. ${SITE_NAME} runs a Model Context Protocol server at ${ENDPOINT} (Streamable HTTP, no API key). Its tools are ${MCP_TOOLS.map((t) => t.name).join(", ")}.`,
          },
        },
        {
          "@type": "Question",
          name: `How do I connect Claude to ${SITE_NAME}?`,
          acceptedAnswer: {
            "@type": "Answer",
            text: `In Claude, add a custom connector with the URL ${ENDPOINT}. In Claude Code, run: ${CLAUDE_CODE}`,
          },
        },
      ],
    },
  ];

  return (
    <main data-track-view='mcp.server-url' className='mx-auto w-full max-w-3xl px-6 py-10 text-ink-primary'>
      <script type='application/ld+json' dangerouslySetInnerHTML={{ __html: jsonLdString(jsonLd) }} />
      <h1 className='text-3xl font-bold mb-3'>{TITLE}</h1>
      <p className='text-ink-muted mb-8'>
        {SITE_NAME} has a <strong className='text-ink-primary'>Model Context Protocol (MCP)</strong> server, so AI
        assistants like Claude, Claude Code and Cursor can read its public songs, workouts and trading stats directly. Only songs marked Public are served. It is
        read-only and needs no API key.
      </p>

      <h2 className='text-xl font-semibold mb-2'>Server URL</h2>
      <Code>{ENDPOINT}</Code>
      <p className='mt-2 text-13 text-ink-muted'>
        Transport: Streamable HTTP (JSON-RPC over POST). Protocol version {MCP_SERVER.protocolVersion}.
      </p>
      <p className='mt-1 mb-8 text-13 text-ink-muted'>
        MCP Registry name: <code className='font-mono text-ink-primary'>{MCP_SERVER.name}</code>.{" "}
        <a data-track='mcp.server-card' href={SERVER_CARD_PATH} className='underline underline-offset-2'>
          Server card
        </a>
      </p>

      <h2 className='text-xl font-semibold mb-3'>Connect</h2>
      <h3 className='font-semibold mt-4 mb-1'>Claude (claude.ai and the desktop app)</h3>
      <p className='text-ink-muted mb-2'>
        Settings → Connectors → Add custom connector, then paste the server URL above.
      </p>
      <h3 className='font-semibold mt-4 mb-1'>Claude Code</h3>
      <Code>{CLAUDE_CODE}</Code>
      <h3 className='font-semibold mt-4 mb-1'>Cursor and other MCP clients</h3>
      <Code>{JSON_CONFIG}</Code>

      <h2 className='text-xl font-semibold mt-10 mb-3'>Tools</h2>
      <ul className='space-y-6'>
        {MCP_TOOLS.map((tool) => {
          const props = Object.entries((tool.inputSchema?.properties ?? {}) as unknown as Record<string, Param>).filter(([, p]) => p);
          return (
            <li key={tool.name}>
              <h3 className='font-mono font-semibold'>{tool.name}</h3>
              <p className='mt-1 text-ink-muted'>{tool.description}</p>
              {props.length > 0 && (
                <ul className='mt-2 space-y-1 text-13'>
                  {props.map(([name, p]) => (
                    <li key={name}>
                      <code className='font-mono text-ink-primary'>{name}</code>
                      {p.type && <span className='text-ink-muted'> ({p.type})</span>}
                      {p.description && <span className='text-ink-muted'>: {p.description}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      <p className='mt-10 text-13 text-ink-muted'>
        Prefer the web? Browse <Link data-track='mcp.public-songs' href='/music/songs' className='underline underline-offset-2'>public songs</Link> or open
        the <Link data-track='mcp.songwriter' href='/music/songwriter' className='underline underline-offset-2'>Songwriter</Link>.
      </p>
    </main>
  );
}
