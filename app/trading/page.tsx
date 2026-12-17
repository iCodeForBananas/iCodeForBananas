import type { Metadata } from "next";
import { pageMetadata } from "@/app/lib/seo";
import WorkspaceLanding, { workspaceTools } from "@/app/components/workspace/WorkspaceLanding";

export const metadata: Metadata = pageMetadata({
  path: "/trading",
  title: "Strategy Backtester and Paper-Trading Leaderboard",
  description: "Backtest dozens of trading strategies on real market data and follow how live paper-trading deployments are doing. Free, in the browser.",
});

export default function TradingPage() {
  return (
    <WorkspaceLanding
      id='trading'
      headline='Test the idea before the money does.'
      lede='Run strategies against years of market data in seconds, then watch the ones that survive trade live on paper.'
      cta={{ href: "/trading/trading-leaderboard", label: "See the leaderboard" }}
      tools={workspaceTools("trading")}
    />
  );
}
