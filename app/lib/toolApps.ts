import type { Metadata } from "next";
import { TOOL_PAGES, type ToolPage } from "./seo";
import { workspaceOf, type Workspace } from "./workspaces";

/**
 * Every tool page is also an app of its own: installed from its page, it
 * opens straight into that tool, scoped to the tool's path, so the Tuner, the
 * Recorder and the Music workspace can sit side by side on a home screen
 * without one taking over the others' pages. A tool's id is the last part of
 * its path, as the link previews use (app/og/[tool]).
 */
export interface ToolApp {
  slug: string;
  tool: ToolPage;
  workspace: Workspace | null;
  /** The tile color of its icon: its workspace's, or the site's yellow. */
  color: string;
}

const SITE_COLOR = "#ffc53d";

export const toolSlug = (path: string): string => path.split("/").pop()!;

// Built on first use: seo.ts imports this file, so TOOL_PAGES is not there yet
// while it loads.
let apps: ToolApp[] | null = null;
export function toolApps(): ToolApp[] {
  apps ??= TOOL_PAGES.map((tool) => {
    const workspace = workspaceOf(tool.path);
    return { slug: toolSlug(tool.path), tool, workspace, color: workspace?.appColors.icon ?? SITE_COLOR };
  });
  return apps;
}

export const toolApp = (slug: string): ToolApp | undefined => toolApps().find((a) => a.slug === slug);

/** The tool app a page belongs to: its own path or anything under it. */
export const toolAppOf = (pathname: string): ToolApp | undefined =>
  toolApps().find((a) => pathname === a.tool.path || pathname.startsWith(`${a.tool.path}/`));

/** Marks a launch from the installed app, so the header can tell which app it is in. */
export const APP_PARAM = "app";

/** Up to two letters for the icon: "Chord Finder" is CF, "Tuner" is Tu. */
export function iconLetters(name: string): string {
  const words = name.split(/\s+/).filter(Boolean);
  return words.length > 1 ? (words[0][0] + words[1][0]).toUpperCase() : name.slice(0, 2);
}

export const toolIcon = (slug: string, variant: "192" | "512" | "maskable") => `/apps/${slug}/icon/${variant}`;

export function toolManifest(app: ToolApp): Response {
  const { slug, tool, workspace } = app;
  const body = {
    id: tool.path,
    name: tool.name,
    short_name: tool.name.length > 12 ? iconLetters(tool.name) : tool.name,
    description: tool.description,
    start_url: `${tool.path}?${APP_PARAM}=${slug}`,
    scope: tool.path,
    display: "standalone",
    background_color: workspace?.appColors.background ?? "#111110",
    theme_color: workspace?.appColors.background ?? "#111110",
    lang: "en",
    icons: [
      { src: toolIcon(slug, "192"), sizes: "192x192", type: "image/png", purpose: "any" },
      { src: toolIcon(slug, "512"), sizes: "512x512", type: "image/png", purpose: "any" },
      { src: toolIcon(slug, "maskable"), sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}

/** What a tool page's metadata adds so it installs as its own app. */
export function toolAppMetadata(path: string): Metadata {
  const slug = toolSlug(path);
  const app = toolApp(slug);
  if (!app) return {};
  return {
    manifest: `/apps/${slug}/manifest.webmanifest`,
    icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: toolIcon(slug, "192") },
    appleWebApp: { capable: true, statusBarStyle: "default", title: app.tool.name },
  };
}
