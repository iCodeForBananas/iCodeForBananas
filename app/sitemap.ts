import type { MetadataRoute } from "next";

const SITE = "https://www.icodeforbananas.com";

// Served at /sitemap.xml. The public tools only: no account pages, no
// per-song pages (those are private or shared by link), and none of the
// retired routes that now answer 404.
const PATHS = [
  "/",
  "/songwriter",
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
  "/algo-backtest",
  "/trading-leaderboard",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PATHS.map((path) => ({
    url: SITE + path,
    changeFrequency: "weekly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
