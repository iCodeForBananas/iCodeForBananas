// Backtest one strategy on one bundled dataset from the command line, with
// the engine and sizing the live dispatcher trades with, for the daily
// trading agent (and anyone at a terminal). Run from the repo root:
//
//   npx tsx scripts/backtest.ts --strategy ibs-mean-reversion --symbol AVGO --interval 1h \
//     --params '{"entryIbs":20}' --sweep '{"exitIbs":[50,75,90]}' --shorts true --top 5
//
// --interval is a live interval (5min, 15min, 30min, 1h, 1d). --params fixes
// values on top of the strategy's defaults; --sweep tries every combination of
// the listed values (at most 2,000). Every run is split in time by the engine:
// parameters are ranked by the in-sample stretch only, and the out-of-sample
// stretch is data the ranking never saw. Prints JSON.
//
// `--list` prints the symbols and intervals there is data for.

import { AVAILABLE_STRATEGIES } from "@/app/strategies";
import { calculateIndicatorsWithParams, deriveRequiredIndicators, runBacktestWithParams, INITIAL_CAPITAL } from "@/app/lib/backtest-engine";
import { LIVE_SIZING, scoreResult, sweepCombinations, TIMEFRAME_FOR_INTERVAL } from "@/app/lib/agentBacktest";
import { cliArgs, coverage, datasetFor, loadBars } from "./backtestData";

function main() {
  const a = cliArgs();

  if (a.list) {
    console.log(JSON.stringify(coverage()));
    return;
  }

  const strategy = AVAILABLE_STRATEGIES[a.strategy];
  if (!strategy) throw new Error(`Unknown --strategy ${a.strategy}. Known: ${Object.keys(AVAILABLE_STRATEGIES).join(", ")}`);
  const symbol = (a.symbol ?? "").toUpperCase();
  if (!TIMEFRAME_FOR_INTERVAL[a.interval]) throw new Error(`--interval must be one of ${Object.keys(TIMEFRAME_FOR_INTERVAL).join(", ")}`);
  const file = datasetFor(symbol, a.interval);
  if (!file) throw new Error(`No ${a.interval} data for ${symbol}. Run with --list to see what there is.`);

  const defaults = Object.fromEntries((strategy.parameters ?? []).map((p) => [p.key, p.default]));
  const fixed = { ...defaults, ...(a.params ? JSON.parse(a.params) : {}) };
  const combos = sweepCombinations(fixed, a.sweep ? JSON.parse(a.sweep) : {});
  const shorts = a.shorts !== "false";
  const top = Math.max(1, Number(a.top ?? 5));

  const bars = loadBars(file);
  const req = deriveRequiredIndicators(strategy.id, combos);
  const indicators = calculateIndicatorsWithParams(bars, req.requiredEMAs, req.requiredSMAs, req.requiredMACDs, req.requiredDonchianPeriods);

  const results = combos.map((params) => scoreResult(runBacktestWithParams(indicators, strategy, params, INITIAL_CAPITAL, LIVE_SIZING, shorts)));
  results.sort((x, y) => y.inSamplePct - x.inSamplePct);

  console.log(
    JSON.stringify(
      {
        strategy: strategy.id,
        symbol,
        interval: a.interval,
        shorts,
        dataset: file.file,
        bars: bars.length,
        from: new Date(bars[0].time).toISOString(),
        to: new Date(bars[bars.length - 1].time).toISOString(),
        combinations: combos.length,
        sizing: "100% of equity per trade, whole shares, signal exits only, 25% drawdown pause for 20 bars, 2 bps slippage: as the live dispatcher trades",
        rankedByInSample: results.slice(0, top),
      },
      null,
      1,
    ),
  );
}

main();
