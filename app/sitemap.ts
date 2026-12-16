import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/site";
import { listPublicSongs } from "@/utils/backend/public";
import { songUrl } from "./music/songwriter/seo";
import { STATIC_PATHS } from "./lib/seo";

// Rebuilt hourly, so a song made public shows up without a deploy.
export const revalidate = 3600;

// Served at /sitemap.xml. The public tools, the public song index and every
// song its owner made public. No account pages, no private or unlisted songs,
// and none of the retired routes that now answer 404. The tool paths come
// from app/lib/seo.ts, so a new tool is listed as soon as it has metadata.
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tools: MetadataRoute.Sitemap = STATIC_PATHS.map((path) => ({
    url: SITE_URL + path,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : path === "/music/songs" || path === "/music/songwriter" ? 0.8 : 0.7,
  }));
  const songs: MetadataRoute.Sitemap = (await listPublicSongs()).map((s) => ({
    url: songUrl(s.id),
    lastModified: s.updated_at ?? undefined,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  return [...tools, ...songs];
}
