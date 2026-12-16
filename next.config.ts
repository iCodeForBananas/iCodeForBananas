import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // An Amplify deployment injects these at build time; inline them for
  // browser code so it talks to the Amplify backend (utils/backend/config.ts).
  // Unset elsewhere, sign-in and saved data are off. The publishable key is
  // meant for browsers: it only grants anon or the signed-in user's role.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
  },
  // The project itself, not a parent folder: in a git worktree (.claude/worktrees/*)
  // Next otherwise picks the main checkout's lockfile as the workspace root and
  // builds files from there.
  turbopack: { root: __dirname },
  // How long the browser's router reuses a page it already has before asking
  // the server again. Going back to a song or the leaderboard within a
  // minute is then instant; the pages refresh their own data on mount.
  experimental: {
    staleTimes: { dynamic: 60, static: 600 },
  },
  // The lead sheet editor became Songwriter. Keep old bookmarks and shared
  // song links working.
  async redirects() {
    return [
      { source: "/lead-sheet-editor", destination: "/music/songwriter", permanent: true },
      // Deeper paths: app/lead-sheet-editor/[...path]/route.ts. Amplify does
      // not fill in :params in a destination here.
      // Chord Explorer's panels became the separate Guitar tools.
      { source: "/chord-explorer", destination: "/music/chord-finder", permanent: true },
      // Guitar settings now sit at the top of every Guitar tool.
      { source: "/guitar/settings", destination: "/music/chord-finder", permanent: true },
      // The Fretboard Quiz was removed.
      { source: "/fretboard-quiz", destination: "/music/scale-tool", permanent: true },
      // Chord Drill was renamed.
      { source: "/chord-drill", destination: "/music/chord-practice", permanent: true },
      // The guitar tools moved from /guitar/<tool> to /<tool>.
      { source: "/guitar", destination: "/", permanent: true },
      // /guitar/<tool>: app/guitar/[...tool]/route.ts, for the same reason.
      // Trading Equity became the Trading Leaderboard.
      { source: "/trading-equity", destination: "/trading/trading-leaderboard", permanent: true },
      // Old email links landed here; the backend's links open the page itself.
      { source: "/auth/callback", destination: "/login", permanent: false },
    ];
  },
  async rewrites() {
    return [
      // Where AI clients look for a site's MCP server (app/lib/mcpCard.ts).
      { source: "/.well-known/ai-catalog.json", destination: "/api/ai-catalog" },
      {
        source: "/.well-known/oauth-authorization-server",
        destination: "/api/oauth/well-known",
      },
      {
        source: "/.well-known/oauth-protected-resource",
        destination: "/api/oauth/protected-resource",
      },
    ];
  },
};

export default nextConfig;
