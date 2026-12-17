// Reads what tradingReview() needs from the owner's backend. Shared by the
// MCP tool get_trading_review_data and GET /api/trading/review.

import { AVAILABLE_STRATEGIES } from "@/app/strategies";
import type { OwnerBackend } from "./ownerBackend";
import type { EquityCurveRow } from "./tradingEquity";
import { clampFillDays, tradingReview, type DeploymentRow, type FillRow } from "./tradingReview";
import { tradingStats } from "./tradingStats";

export async function loadTradingReviewData(
  { db, ownerId }: Pick<OwnerBackend, "db" | "ownerId">,
  opts: { fillDays?: unknown; deployment?: unknown } = {}
) {
  const now = Date.now();
  const fillDays = clampFillDays(opts.fillDays);
  const since = new Date(now - fillDays * 86_400_000).toISOString();

  const [curves, deployments, fills] = await Promise.all([
    db.rpc("trading_equity_curves", { p_user_id: ownerId }),
    db.from("strategy_deployments").select("*").eq("user_id", ownerId).order("created_at", { ascending: true }),
    db
      .from("trading_fills")
      .select("*")
      .eq("user_id", ownerId)
      .gte("fill_time", since)
      .order("fill_time", { ascending: true })
      .limit(5000),
  ]);
  if (curves.error) throw curves.error;
  if (deployments.error) throw deployments.error;
  if (fills.error) throw fills.error;

  const q = typeof opts.deployment === "string" ? opts.deployment.trim().toLowerCase() : "";
  const match = (...vals: string[]) => !q || vals.some((v) => v.toLowerCase().includes(q));
  const rows = ((curves.data ?? []) as EquityCurveRow[]).filter((r) => match(r.deployment_id, r.symbol, r.strategy_id));
  const deps = ((deployments.data ?? []) as DeploymentRow[]).filter((d) => match(d.id, d.symbol, d.strategy_id));
  const depIds = new Set([...deps.map((d) => d.id), ...rows.map((r) => r.deployment_id)]);

  return tradingReview({
    now,
    fillDays,
    stats: tradingStats(rows, now, true),
    deployments: deps,
    fills: ((fills.data ?? []) as FillRow[]).filter((f) => depIds.has(f.deployment_id)),
    strategies: AVAILABLE_STRATEGIES,
  });
}
