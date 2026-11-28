import type { Metadata } from "next";
import { cookies } from "next/headers";
import { createClient } from "@/utils/supabase/server";
import type { DeploymentConfig } from "@/app/lib/deploymentDetails";
import TradingLeaderboardContent from "./TradingLeaderboardContent";

export const metadata: Metadata = {
  title: "Trading Leaderboard",
  description: "Your live paper-trading strategies ranked by return, each indexed to $10,000.",
  openGraph: {
    title: "Trading Leaderboard",
    description: "Your live paper-trading strategies ranked by return, each indexed to $10,000.",
    type: "website",
  },
};

// How each of the signed-in user's deployments is set to run, from
// public.strategy_deployments (the dispatcher's list). Per user, so read on
// every request with their session. If it can't be read the page still
// renders, without the Schedule, Sizing and Limits lines.
export const dynamic = "force-dynamic";

interface ConfigRow {
  id: string;
  enabled: boolean;
  enable_shorts: boolean;
  starting_equity: number;
  position_size_pct: number;
  max_daily_loss_pct: number;
  drawdown_limit_pct: number;
  drawdown_pause_bars: number;
  /** Missing until the 20261125 migration has run. */
  teardown_requested_at?: string | null;
}

type Supabase = ReturnType<typeof createClient>;

async function loadConfigs(supabase: Supabase): Promise<DeploymentConfig[]> {
  try {
    const { data, error } = await supabase.rpc("strategy_deployment_configs");
    if (error || !data) return [];
    const rows = data as ConfigRow[];
    return rows.map((r) => ({
      id: r.id,
      enabled: r.enabled,
      enableShorts: r.enable_shorts,
      startingEquity: r.starting_equity,
      positionSizePct: r.position_size_pct,
      maxDailyLossPct: r.max_daily_loss_pct,
      drawdownLimitPct: r.drawdown_limit_pct,
      drawdownPauseBars: r.drawdown_pause_bars,
      tearingDown: r.teardown_requested_at != null,
    }));
  } catch {
    return [];
  }
}

export default async function TradingLeaderboardPage() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY) {
    return <TradingLeaderboardContent signedIn={false} />;
  }
  const supabase = createClient(await cookies());
  const { data } = await supabase.auth.getUser();
  if (!data.user) return <TradingLeaderboardContent signedIn={false} />;
  return <TradingLeaderboardContent signedIn deploymentConfigs={await loadConfigs(supabase)} />;
}
