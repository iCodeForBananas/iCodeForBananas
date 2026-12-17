// Everything a daily strategy review needs, in one JSON document, for the MCP
// tool get_trading_review_data and GET /api/trading/review: each live
// deployment's settings, last run and live statistics, its recent fills, and
// the catalog of strategies it could switch to. Built from rows the server
// has already read (tradingReviewData.ts). Pure.

import type { StrategyDefinition } from "@/app/strategies/types";
import type { TradingStats } from "./tradingStats";

export const REVIEW_FILL_DAYS_DEFAULT = 30;
export const REVIEW_FILL_DAYS_MAX = 365;
const REPO = "https://github.com/iCodeForBananas/iCodeForBananas";

/** A public.strategy_deployments row. */
export interface DeploymentRow {
  id: string;
  user_id?: string;
  strategy_id: string;
  symbol: string;
  bar_interval: string;
  params: Record<string, unknown>;
  enable_shorts: boolean;
  starting_equity: number;
  position_size_pct: number;
  max_daily_loss_pct: number;
  drawdown_limit_pct: number;
  drawdown_pause_bars: number;
  min_bars: number;
  history_days: number;
  enabled: boolean;
  backtest: unknown;
  last_run_at: string | null;
  last_action: string | null;
  last_reason: string | null;
  last_error: string | null;
  created_at: string;
  updated_at: string;
  teardown_requested_at: string | null;
}

/** A public.trading_fills row. */
export interface FillRow {
  deployment_id: string;
  order_id: string;
  action: string;
  position_side: string;
  order_side: string;
  shares: number;
  fill_price: number;
  fill_time: string;
  reason: string | null;
  entry_price: number | null;
  trade_pnl: number | null;
  realized_pnl_total: number;
  equity_after: number;
  source: string;
  [key: string]: unknown;
}

export function clampFillDays(v: unknown): number {
  const n = Math.trunc(Number(v));
  if (v === undefined || v === null || !Number.isFinite(n) || n < 1) return REVIEW_FILL_DAYS_DEFAULT;
  return Math.min(n, REVIEW_FILL_DAYS_MAX);
}

const sourceUrl = (strategyId: string) => `${REPO}/blob/main/app/strategies/${strategyId}.ts`;

function strategyCatalogEntry(s: StrategyDefinition) {
  return {
    id: s.id,
    name: s.name,
    description: s.description,
    source: sourceUrl(s.id),
    parameters: (s.parameters ?? []).map((p) => ({
      key: p.key,
      name: p.name,
      description: p.description,
      type: p.type,
      default: p.default,
      ...(p.min !== undefined ? { min: p.min } : {}),
      ...(p.max !== undefined ? { max: p.max } : {}),
      ...(p.step !== undefined ? { step: p.step } : {}),
      ...(p.options ? { options: p.options } : {}),
    })),
  };
}

export interface ReviewInput {
  now: number;
  fillDays: number;
  stats: TradingStats;
  deployments: DeploymentRow[];
  fills: FillRow[];
  strategies: Record<string, StrategyDefinition>;
}

export function tradingReview({ now, fillDays, stats, deployments, fills, strategies }: ReviewInput) {
  const statsById = new Map(stats.deployments.map((d) => [d.id, d]));
  const fillsById = new Map<string, FillRow[]>();
  for (const f of fills) {
    const list = fillsById.get(f.deployment_id) ?? [];
    list.push(f);
    fillsById.set(f.deployment_id, list);
  }

  const out = deployments.map((d) => {
    const own = (fillsById.get(d.id) ?? []).slice().sort((a, b) => Date.parse(a.fill_time) - Date.parse(b.fill_time));
    return {
      id: d.id,
      status: d.teardown_requested_at ? "removing" : d.enabled ? "enabled" : "paused",
      strategyId: d.strategy_id,
      strategySource: sourceUrl(d.strategy_id),
      symbol: d.symbol,
      barInterval: d.bar_interval,
      params: d.params,
      enableShorts: d.enable_shorts,
      risk: {
        startingEquity: d.starting_equity,
        positionSizePct: d.position_size_pct,
        maxDailyLossPct: d.max_daily_loss_pct,
        drawdownLimitPct: d.drawdown_limit_pct,
        drawdownPauseBars: d.drawdown_pause_bars,
      },
      minBars: d.min_bars,
      historyDays: d.history_days,
      createdAt: d.created_at,
      lastRun: { at: d.last_run_at, action: d.last_action, reason: d.last_reason, error: d.last_error },
      /** The backtest result it was deployed from, as saved by the deploy dialog. */
      backtest: d.backtest ?? null,
      /** Live statistics; null when it hasn't reported in 7 days. */
      live: statsById.get(d.id) ?? null,
      fills: own.map((f) => ({
        time: f.fill_time,
        action: f.action,
        side: f.position_side,
        orderSide: f.order_side,
        shares: f.shares,
        price: f.fill_price,
        entryPrice: f.entry_price,
        tradePnl: f.trade_pnl,
        realizedPnlTotal: f.realized_pnl_total,
        equityAfter: f.equity_after,
        reason: f.reason,
        source: f.source,
      })),
    };
  });

  // Reporting deployments with no settings row (removed, or hand-run) still count.
  const known = new Set(deployments.map((d) => d.id));
  const orphans = stats.deployments.filter((d) => !known.has(d.id));

  const inUse = new Set(deployments.map((d) => d.strategy_id));
  const catalog = Object.values(strategies).map(strategyCatalogEntry);

  return {
    generatedAt: new Date(now).toISOString(),
    notes: [
      ...stats.notes,
      `fills covers the last ${fillDays} days; live and portfolio cover each deployment since its first report.`,
      "Only one enabled deployment per symbol: one account holds one net position per symbol.",
      "To change a strategy's parameters, deploy the new settings from /trading/algo-backtest; editing strategy code needs a CDK deploy of trading/.",
    ],
    portfolio: stats.portfolio,
    deployments: out,
    reportingWithoutSettings: orphans,
    strategies: {
      inUse: catalog.filter((s) => inUse.has(s.id)),
      available: catalog.filter((s) => !inUse.has(s.id)).map(({ id, name, description, source }) => ({ id, name, description, source })),
    },
  };
}

export type TradingReview = ReturnType<typeof tradingReview>;
