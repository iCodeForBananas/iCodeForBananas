import type { Metadata, Viewport } from "next";
import { WORKSPACES, type WorkspaceId } from "./workspaces";

/**
 * A workspace's web app manifest. Its scope is the workspace's own prefix, so
 * an installed Music app keeps only /music pages and a link to /workout opens
 * the Workout app (or the browser) instead: the apps never overlap. The id is
 * the prefix too, so each installs as a separate app.
 */
export function workspaceManifest(id: WorkspaceId): Response {
  const ws = WORKSPACES[id];
  const body = {
    id: `/${id}`,
    name: ws.name,
    short_name: ws.shortName,
    description: ws.description,
    start_url: `/${id}`,
    scope: `/${id}`,
    display: "standalone",
    background_color: ws.appColors.background,
    theme_color: ws.appColors.background,
    lang: "en",
    icons: [
      { src: `/icons/${id}-192.png`, sizes: "192x192", type: "image/png", purpose: "any" },
      { src: `/icons/${id}-512.png`, sizes: "512x512", type: "image/png", purpose: "any" },
      { src: `/icons/${id}-maskable-512.png`, sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: { "Content-Type": "application/manifest+json; charset=utf-8" },
  });
}

/** The metadata a workspace's layout carries: its manifest, icon and home-screen name. */
export function workspaceMetadata(id: WorkspaceId): Metadata {
  const ws = WORKSPACES[id];
  return {
    manifest: `/${id}/manifest.webmanifest`,
    icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }], apple: `/icons/${id}-192.png` },
    appleWebApp: { capable: true, statusBarStyle: "default", title: ws.shortName },
  };
}

/** The browser bar on the page's own plane: the workspace's gray-1, light and dark. */
export function workspaceViewport(id: WorkspaceId): Viewport {
  return {
    themeColor: [
      { media: "(prefers-color-scheme: light)", color: WORKSPACES[id].appColors.light },
      { media: "(prefers-color-scheme: dark)", color: WORKSPACES[id].appColors.background },
    ],
  };
}
