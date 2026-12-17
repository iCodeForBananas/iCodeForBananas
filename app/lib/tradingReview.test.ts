import { describe, expect, it } from "vitest";
import type { StrategyDefinition } from "@/app/strategies/types";
import { clampFillDays, tradingReview, type DeploymentRow, type FillRow } from "./tradingReview";
import type { DeploymentStats, TradingStats } from "./tradingStats";

const strategy = (id: string): StrategyDefinition => ({
  id,
  name: id.toUpperCase(),
  description: `${id} desc`,
  handler: (() => null) as unknown as StrategyDefinition["handler"],
  parameters: [{ key: "p", name: "P", description: "a period", type: "number", default: 5, min: 1, max: 50 }],
});

const dep = (id: string, strategy_id: string, extra: Partial<DeploymentRow> = {}): DeploymentRow => ({
  id, user_id: "owner", strategy_id, symbol: "AVGO", bar_interval: "1h", params: { p: 3 }, enable_shorts: true,
  starting_equity: 10000, position_size_pct: 100, max_daily_loss_pct: 5, drawdown_limit_pct: 20,
  drawdown_pause_bars: 10, min_bars: 50, history_days: 30, enabled: true, backtest: { returnPct: 12 },
  last_run_at: "2026-12-17T16:30:00Z", last_action: "hold", last_reason: "no signal", last_error: null,
  created_at: "2026-11-01T00:00:00Z", updated_at: "2026-11-01T00:00:00Z", teardown_requested_at: null, ...extra,
});

const fill = (deployment_id: string, fill_time: string): FillRow => ({
  deployment_id, order_id: fill_time, action: "close", position_side: "long", order_side: "sell", shares: 10,
  fill_price: 100, fill_time, reason: "exit", entry_price: 95, trade_pnl: 50, realized_pnl_total: 50,
  equity_after: 10050, source: "live", user_id: "owner",
});

const stats = (ids: string[]): TradingStats => ({
  generatedAt: "", notes: ["n1"],
  portfolio: { deployments: ids.length, totalStartingEquity: 0, totalEquity: 0, totalReturnPct: 0, tradesClosed: 0, winRatePct: null, best: null, worst: null },
  deployments: ids.map((id) => ({ id, returnPct: 1 }) as DeploymentStats),
});

describe("tradingReview", () => {
  const r = tradingReview({
    now: Date.parse("2026-12-17T22:00:00Z"),
    fillDays: 30,
    stats: stats(["a", "orphan"]),
    deployments: [dep("a", "ibs"), dep("b", "ema", { enabled: false })],
    fills: [fill("a", "2026-12-10T15:00:00Z"), fill("a", "2026-12-02T15:00:00Z"), fill("b", "2026-12-03T15:00:00Z")],
    strategies: { ibs: strategy("ibs"), ema: strategy("ema"), rsi: strategy("rsi") },
  });

  it("joins settings, live stats and fills per deployment, fills oldest first", () => {
    const a = r.deployments.find((d) => d.id === "a")!;
    expect(a.status).toBe("enabled");
    expect(a.live?.returnPct).toBe(1);
    expect(a.fills.map((f) => f.time)).toEqual(["2026-12-02T15:00:00Z", "2026-12-10T15:00:00Z"]);
    expect(a.risk.drawdownLimitPct).toBe(20);
    expect(a.strategySource).toMatch(/app\/strategies\/ibs\.ts$/);
    expect(a).not.toHaveProperty("user_id");
  });

  it("marks paused deployments and those without live stats", () => {
    const b = r.deployments.find((d) => d.id === "b")!;
    expect(b.status).toBe("paused");
    expect(b.live).toBeNull();
    expect(b.fills).toHaveLength(1);
  });

  it("lists reporting deployments that have no settings row", () => {
    expect(r.reportingWithoutSettings.map((d) => d.id)).toEqual(["orphan"]);
  });

  it("splits the catalog into strategies in use, with parameters, and the rest", () => {
    expect(r.strategies.inUse.map((s) => s.id).sort()).toEqual(["ema", "ibs"]);
    expect(r.strategies.inUse[0].parameters[0]).toMatchObject({ key: "p", min: 1, max: 50 });
    expect(r.strategies.available.map((s) => s.id)).toEqual(["rsi"]);
  });

  it("keeps the stats notes and adds its own", () => {
    expect(r.notes[0]).toBe("n1");
    expect(r.notes.some((n) => n.includes("30 days"))).toBe(true);
  });
});

describe("clampFillDays", () => {
  it("defaults, floors and caps", () => {
    expect(clampFillDays(undefined)).toBe(30);
    expect(clampFillDays("abc")).toBe(30);
    expect(clampFillDays(0)).toBe(30);
    expect(clampFillDays(7.9)).toBe(7);
    expect(clampFillDays(9999)).toBe(365);
  });
});
