import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The project itself, not a parent folder: in a git worktree (.claude/worktrees/*)
  // Next otherwise picks the main checkout's lockfile as the workspace root and
  // builds files from there.
  turbopack: { root: __dirname },
  // The Amplify backend's URL and publishable key, for browser code
  // (utils/backend/client.ts). Amplify sets both on each deployment of an app
  // with a backend, and `aws amplifygen3 local run` sets them for the dev
  // server. Neither is a secret: the key only grants anon or the signed-in user.
  env: {
    AMPLIFY_BACKEND_URL: process.env.AMPLIFY_BACKEND_URL ?? "",
    AMPLIFY_BACKEND_PUBLISHABLE_KEY: process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? "",
  },
  outputFileTracingIncludes: {
    "/api/strategy-source": ["./app/strategies/**"],
  },
  // The lead sheet editor became Songwriter. Keep old bookmarks and shared
  // song links working.
  async redirects() {
    return [
      { source: "/lead-sheet-editor", destination: "/songwriter", permanent: true },
      { source: "/lead-sheet-editor/:path*", destination: "/songwriter/:path*", permanent: true },
      // Chord Explorer's panels became the separate Guitar tools.
      { source: "/chord-explorer", destination: "/guitar/chord-finder", permanent: true },
      // Guitar settings now sit at the top of every Guitar tool.
      { source: "/guitar/settings", destination: "/guitar/chord-finder", permanent: true },
      // The Fretboard Quiz was removed.
      { source: "/fretboard-quiz", destination: "/guitar/scale-tool", permanent: true },
      // Trading Equity became the Trading Leaderboard.
      { source: "/trading-equity", destination: "/trading-leaderboard", permanent: true },
    ];
  },
  async rewrites() {
    return [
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
