import { afterEach, describe, expect, it } from "vitest";
import { AVAILABLE_STRATEGIES } from "@/app/strategies";
import { buildAgentDeployment, LAMBDA_STRATEGIES, MIN_BARS_FLOOR, requireAgentToken, withAgentLog } from "./tradingAgent";

describe("buildAgentDeployment", () => {
  it("fills the dispatcher's default risk and works out warmup and history", () => {
    const r = buildAgentDeployment({ strategy_id: "ibs-mean-reversion", symbol: "avgo", interval: "1h", params: { entryIbs: 20 }, enable_shorts: true });
    if ("errors" in r) throw new Error(r.errors.join("; "));
    expect(r.input).toMatchObject({
      strategyId: "ibs-mean-reversion",
      symbol: "AVGO",
      interval: "1h",
      enableShorts: true,
      startingEquity: 10000,
      positionSizePct: 100,
      drawdownLimitPct: 25,
    });
    expect(r.input.params).toEqual({ entryIbs: 20, exitIbs: 80, trendFilter: false });
    expect(r.input.minBars).toBeGreaterThanOrEqual(MIN_BARS_FLOOR);
    expect(r.input.historyDays).toBeGreaterThan(0);
  });

  it("defaults to long only", () => {
    const r = buildAgentDeployment({ strategy_id: "ema-price-cross", symbol: "SPY", interval: "1d" });
    expect("input" in r && r.input.enableShorts).toBe(false);
  });

  it("refuses unknown strategies, parameters and intervals", () => {
    expect(buildAgentDeployment({ strategy_id: "nope", symbol: "SPY", interval: "1h" })).toEqual({ errors: ['Unknown strategy_id "nope"'] });
    const r = buildAgentDeployment({ strategy_id: "ibs-mean-reversion", symbol: "SPY", interval: "1m", params: { bogus: 1 } });
    expect("errors" in r && r.errors.join(" ")).toMatch(/interval must be one of.*Unknown parameter "bogus"/);
  });

  it("refuses a warmup that doesn't fit the intraday history Tradier keeps", () => {
    const r = buildAgentDeployment({ strategy_id: "ema-crossover", symbol: "SPY", interval: "1h", params: { fastPeriod: 50, slowPeriod: 400 } });
    expect("errors" in r && r.errors.join(" ")).toMatch(/don't fit in the 40 days/);
  });
});

describe("withAgentLog", () => {
  const entry = { at: "2026-12-17T21:00:00Z", action: "pause" as const, reason: "drawdown 21% over its 20% limit" };
  it("appends to the log and keeps the backtest", () => {
    const once = withAgentLog({ returnPct: 12 }, entry);
    expect(withAgentLog(once, entry)).toEqual({ returnPct: 12, agentLog: [entry, entry] });
  });
  it("starts from nothing or wraps a non-object", () => {
    expect(withAgentLog(null, entry)).toEqual({ agentLog: [entry] });
    expect(withAgentLog([1], entry)).toEqual({ original: [1], agentLog: [entry] });
  });
});

describe("requireAgentToken", () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });
  it("refuses when unset, and checks the token", () => {
    delete process.env.TRADING_AGENT_TOKEN;
    delete process.env.TRADING_REVIEW_EMAIL_TOKEN;
    expect(() => requireAgentToken("x")).toThrow(/isn't set up/);
    process.env.TRADING_REVIEW_EMAIL_TOKEN = "secret-token";
    expect(() => requireAgentToken("nope")).toThrow("Invalid token");
    expect(() => requireAgentToken(undefined)).toThrow("Invalid token");
    expect(() => requireAgentToken("secret-token")).not.toThrow();
    process.env.TRADING_AGENT_TOKEN = "agent";
    expect(() => requireAgentToken("agent")).not.toThrow();
  });
});

describe("the dispatcher Lambda's strategies", () => {
  it("are all in the registry", () => {
    for (const id of LAMBDA_STRATEGIES) expect(AVAILABLE_STRATEGIES[id], id).toBeDefined();
  });
  it("gate deploys of strategies newer than the Lambda, unless asked to ignore it", () => {
    const fresh = Object.keys(AVAILABLE_STRATEGIES).find((id) => !LAMBDA_STRATEGIES.has(id));
    if (!fresh) return;
    const r = buildAgentDeployment({ strategy_id: fresh, symbol: "SPY", interval: "1h" });
    expect("errors" in r && r.errors[0]).toMatch(/isn't in the dispatcher Lambda/);
    expect("input" in buildAgentDeployment({ strategy_id: fresh, symbol: "SPY", interval: "1h" }, { ignoreLambda: true })).toBe(true);
  });
});
