// What the daily trading agent (a scheduled Claude task) may change, through
// the MCP tools deploy_paper_strategy, pause_paper_strategy and
// remove_paper_strategy. Every change is a row in public.strategy_deployments,
// the same write the backtester's "Deploy strategy" makes; the dispatcher
// Lambda then paper-trades it on Tradier's sandbox (trading/runtime/tradier.ts
// refuses any other host), so nothing here can reach real money.
//
// The MCP server has no login, so each tool needs the agent token
// (TRADING_AGENT_TOKEN, else TRADING_REVIEW_EMAIL_TOKEN). Guardrails on top of
// the runtime's own validation: the dispatcher's default risk settings and
// $10,000 of paper equity for every deployment, a cap on how many run at once,
// and a note of why, kept in the row's backtest JSON under agentLog.

import { timingSafeEqual } from "node:crypto";
import { AVAILABLE_STRATEGIES } from "@/app/strategies";
import { strategyWarmup } from "./strategyWarmup";
import { historyWindow } from "@/app/trading/algo-backtest/deployPrompt";
import { deploymentToRow, validateAppDeployment, APP_INTERVALS, type AppDeploymentInput } from "@/trading/runtime/app-deployments";
import { DEFAULTS, type Interval } from "@/trading/runtime/config";
import type { OwnerBackend } from "./ownerBackend";
import lambdaStrategies from "@/trading/lambda-strategies.json";

/** Most deployments enabled at once; the agent has to cut one to add past it. */
export const MAX_ENABLED = 20;
/** Strategies the deployed dispatcher Lambda carries; see trading/scripts/lambda-strategies.ts. */
export const LAMBDA_STRATEGIES = new Set<string>(lambdaStrategies.strategies);
/** Fewest bars a deployment waits for, whatever its warmup says. */
export const MIN_BARS_FLOOR = 50;

type ParamValue = number | boolean | string;

export interface AgentLogEntry {
  at: string;
  action: "deploy" | "pause" | "remove";
  reason: string;
}

function tokenMatches(given: unknown, expected: string): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Throws unless `token` is the agent token. */
export function requireAgentToken(token: unknown): void {
  const expected = process.env.TRADING_AGENT_TOKEN || process.env.TRADING_REVIEW_EMAIL_TOKEN;
  if (!expected) throw new Error("The trading agent isn't set up: TRADING_AGENT_TOKEN is unset on the server");
  if (!tokenMatches(token, expected)) throw new Error("Invalid token");
}

function reasonOf(v: unknown): string {
  if (typeof v !== "string" || v.trim().length < 10) throw new Error("reason is required: say why, with the numbers behind it");
  return v.trim().slice(0, 2000);
}

/**
 * The deployment the agent asked for, with every risk setting the
 * dispatcher's default and the warmup and history window worked out from the
 * strategy, or the reasons it can't be deployed. Pure.
 */
export function buildAgentDeployment(
  args: Record<string, unknown>,
  opts: { ignoreLambda?: boolean } = {},
): { input: AppDeploymentInput } | { errors: string[] } {
  const errors: string[] = [];
  const strategyId = String(args.strategy_id ?? "");
  const strategy = AVAILABLE_STRATEGIES[strategyId];
  if (!strategy) return { errors: [`Unknown strategy_id "${strategyId}"`] };
  if (!opts.ignoreLambda && !LAMBDA_STRATEGIES.has(strategyId))
    return { errors: [`${strategyId} isn't in the dispatcher Lambda yet (trading/lambda-strategies.json): it trades once the trading deploy workflow has shipped it`] };
  const symbol = String(args.symbol ?? "").toUpperCase();
  const interval = String(args.interval ?? "");
  if (!(APP_INTERVALS as readonly string[]).includes(interval)) errors.push(`interval must be one of ${APP_INTERVALS.join(", ")}`);

  const raw = (args.params && typeof args.params === "object" ? args.params : {}) as Record<string, unknown>;
  const defs = strategy.parameters ?? [];
  const known = new Set(defs.map((p) => p.key));
  for (const k of Object.keys(raw)) if (!known.has(k)) errors.push(`Unknown parameter "${k}" for ${strategyId}; it takes ${[...known].join(", ") || "none"}`);
  const params: Record<string, ParamValue> = Object.fromEntries(defs.map((p) => [p.key, (raw[p.key] as ParamValue | undefined) ?? p.default]));

  const warmup = strategyWarmup(strategy, params);
  if (warmup.kind === "unknown" && !strategy.minBars) errors.push(`Can't work out how many bars ${strategyId} needs: ${warmup.reason}`);
  const own = strategy.minBars?.(params, interval) ?? 0;
  const minBars = Math.max(MIN_BARS_FLOOR, own, warmup.kind === "unknown" ? 0 : warmup.bars);
  const win = historyWindow(interval, minBars);
  if (!win.fits) errors.push(`${minBars} ${interval} bars don't fit in the ${win.historyDays} days of history Tradier keeps; use a longer interval or shorter periods`);
  if (errors.length) return { errors };

  const input: AppDeploymentInput = {
    strategyId,
    symbol,
    interval: interval as Interval,
    params,
    enableShorts: args.enable_shorts === true,
    startingEquity: DEFAULTS.startingEquity,
    positionSizePct: DEFAULTS.positionSizePct,
    maxDailyLossPct: DEFAULTS.maxDailyLossPct,
    drawdownLimitPct: DEFAULTS.drawdownLimitPct,
    drawdownPauseBars: DEFAULTS.drawdownPauseBars,
    minBars,
    historyDays: win.historyDays,
  };
  const invalid = validateAppDeployment({ ...input, enabled: true });
  return invalid.length ? { errors: invalid } : { input };
}

/** The row's backtest JSON with one more agentLog entry. Pure. */
export function withAgentLog(backtest: unknown, entry: AgentLogEntry, extra?: Record<string, unknown>): Record<string, unknown> {
  const base: Record<string, unknown> = backtest && typeof backtest === "object" && !Array.isArray(backtest) ? { ...(backtest as Record<string, unknown>) } : backtest == null ? {} : { original: backtest };
  const log = Array.isArray(base.agentLog) ? (base.agentLog as AgentLogEntry[]) : [];
  return { ...base, ...(extra ?? {}), agentLog: [...log, entry] };
}

const COLUMNS = "id, strategy_id, symbol, bar_interval, params, enable_shorts, enabled, backtest, teardown_requested_at";

type Db = OwnerBackend["db"];

function dbError(err: { code?: string; message: string }, symbol?: string): Error {
  if (err.code === "23505") return new Error(`${symbol ?? "That symbol"} already has an enabled deployment; pause or remove it first (one account holds one position per symbol)`);
  return new Error(err.message);
}

export async function deployPaperStrategy({ db, ownerId }: { db: Db; ownerId: string }, args: Record<string, unknown>) {
  requireAgentToken(args.token);
  const reason = reasonOf(args.reason);
  const built = buildAgentDeployment(args);
  if ("errors" in built) throw new Error(`Not deployed: ${built.errors.join("; ")}`);
  const row = deploymentToRow(built.input);

  const { data: existing, error: readErr } = await db.from("strategy_deployments").select(COLUMNS).eq("user_id", ownerId);
  if (readErr) throw dbError(readErr);
  const rows = (existing ?? []) as { id: string; symbol: string; enabled: boolean; backtest: unknown }[];
  const same = rows.find((r) => r.id === row.id);
  const enabled = rows.filter((r) => r.enabled && r.id !== row.id);
  if (enabled.length >= MAX_ENABLED) throw new Error(`Not deployed: ${enabled.length} deployments are enabled, the most allowed is ${MAX_ENABLED}; cut one first`);
  const clash = enabled.find((r) => r.symbol === row.symbol);
  if (clash) throw new Error(`Not deployed: ${row.symbol} already has an enabled deployment, ${clash.id}; pause or remove it first`);

  const entry: AgentLogEntry = { at: new Date().toISOString(), action: "deploy", reason };
  const backtest = withAgentLog(same?.backtest ?? null, entry, args.backtest && typeof args.backtest === "object" ? { agentBacktest: args.backtest } : undefined);
  const { data, error } = await db
    .from("strategy_deployments")
    .upsert({ ...row, enabled: true, teardown_requested_at: null, backtest, user_id: ownerId }, { onConflict: "id" })
    .select(COLUMNS)
    .single();
  if (error) throw dbError(error, row.symbol);
  return { deployed: data, resumed: Boolean(same), note: "The dispatcher picks it up on its next 5-minute tick and trades from the next bar." };
}

async function updateOwn(db: Db, ownerId: string, id: unknown, action: "pause" | "remove", reason: string) {
  if (typeof id !== "string" || !id) throw new Error("id is required");
  const { data: current, error: readErr } = await db.from("strategy_deployments").select(COLUMNS).eq("id", id).eq("user_id", ownerId).maybeSingle();
  if (readErr) throw dbError(readErr);
  if (!current) throw new Error(`No deployment ${id}`);
  const backtest = withAgentLog((current as { backtest: unknown }).backtest, { at: new Date().toISOString(), action, reason });
  const change =
    action === "pause"
      ? { enabled: false, backtest }
      : { enabled: false, teardown_requested_at: new Date().toISOString(), backtest };
  const { data, error } = await db.from("strategy_deployments").update(change).eq("id", id).eq("user_id", ownerId).select(COLUMNS).maybeSingle();
  if (error) throw dbError(error);
  return data;
}

export async function pausePaperStrategy({ db, ownerId }: { db: Db; ownerId: string }, args: Record<string, unknown>) {
  requireAgentToken(args.token);
  const data = await updateOwn(db, ownerId, args.id, "pause", reasonOf(args.reason));
  return { paused: data, note: "Paused: it stops trading but any open position stays open. Use remove_paper_strategy to close it." };
}

export async function removePaperStrategy({ db, ownerId }: { db: Db; ownerId: string }, args: Record<string, unknown>) {
  requireAgentToken(args.token);
  const data = await updateOwn(db, ownerId, args.id, "remove", reasonOf(args.reason));
  return { removing: data, note: "The dispatcher closes its position at market on its next tick while the market is open, then deletes the row." };
}
