import { toolMetadata } from "@/app/lib/seo";
import TradingLeaderboardContent from "./TradingLeaderboardContent";

export const metadata = toolMetadata("/trading/trading-leaderboard");

// Static, so it is served from the CDN and the router can prefetch all of it:
// who is signed in and how their deployments are set to run are both read in
// the browser (TradingLeaderboardContent), like the rest of the page's data.
export default function TradingLeaderboardPage() {
  return <TradingLeaderboardContent />;
}
