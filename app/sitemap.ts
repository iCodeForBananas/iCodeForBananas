import type { MetadataRoute } from "next";
import { SITE_URL } from "./lib/site";
import { listPublicSongs } from "@/utils/backend/public";
import { songUrl } from "./songwriter/seo";

// Rebuilt hourly, so a song made public shows up without a deploy.
export const revalidate = 3600;

// Served at /sitemap.xml. The public tools, the public song index and every
// song its owner made public. No account pages, no private or unlisted songs,
// and none of the retired routes that now answer 404.
const PATHS = [
  "/",
  "/songwriter",
  "/songs",
  "/mcp",
  "/recorder",
  "/chord-finder",
  "/scale-tool",
  "/circle-of-fifths",
  "/progressions",
  "/chord-voicings",
  "/chord-inversions",
  "/inversion-picker",
  "/fretboard-architect",
  "/tuner",
  "/voice-range",
  "/ascii-player",
  "/brainy-bloom",
  "/workout-tracker",
  "/timer",
  "/space-math",
  "/letter-monster",
  "/algo-backtest",
  "/trading-leaderboard",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const tools: MetadataRoute.Sitemap = PATHS.map((path) => ({
    url: SITE_URL + path,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : path === "/songs" ? 0.8 : 0.7,
  }));
  const songs: MetadataRoute.Sitemap = (await listPublicSongs()).map((s) => ({
    url: songUrl(s.id),
    lastModified: s.updated_at ?? undefined,
    changeFrequency: "monthly",
    priority: 0.6,
  }));
  return [...tools, ...songs];
}
