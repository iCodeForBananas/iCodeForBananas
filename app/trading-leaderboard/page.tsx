import type { Metadata } from "next";
import TradingLeaderboardContent from "./TradingLeaderboardContent";

export const metadata: Metadata = {
  alternates: { canonical: "/trading-leaderboard" },
  title: "Trading Leaderboard",
  description: "Your live paper-trading strategies ranked by return, each indexed to $10,000.",
  openGraph: {
    title: "Trading Leaderboard",
    description: "Your live paper-trading strategies ranked by return, each indexed to $10,000.",
    type: "website",
  },
};

// Static, so it is served from the CDN and the router can prefetch all of it:
// who is signed in and how their deployments are set to run are both read in
// the browser (TradingLeaderboardContent), like the rest of the page's data.
export default function TradingLeaderboardPage() {
  return <TradingLeaderboardContent />;
}
