// Backtest across strategies, symbols and intervals until one passes the bar
// for a paper deployment (trading/AGENT.md), for the daily trading agent. Run
// from the repo root:
//
//   npx tsx scripts/find-strategy.ts --want 1 --minutes 15
//
// Each candidate is a strategy on a symbol at a live interval, long only and
// long and short. Its parameters are swept over a coarse grid of each range
// (--points per parameter), ranked by the in-sample stretch only, and the
// best that clears the bar must also be robust: most of its neighbours on the
// grid have to pass too, so a lone lucky setting doesn't count. Candidates are
// tried in a shuffled order seeded by the date (--seed to repeat one), so each
// day explores somewhere new. It stops at --want finds or after --minutes.
//
// Symbols that already have an enabled deployment are skipped (read from the
// live site; --offline skips that), and so are --exclude ones. Narrow with
// --strategies a,b --symbols X,Y --intervals 1h,1d. Each find comes with the
// arguments for deploy_paper_strategy, apart from the token and reason.

import { AVAILABLE_STRATEGIES } from "@/app/strategies";
import { calculateIndicatorsWithParams, deriveRequiredIndicators, runBacktestWithParams, INITIAL_CAPITAL } from "@/app/lib/backtest-engine";
import {
  barFailures,
  comboKey,
  gridSize,
  LIVE_SIZING,
  neighbourKeys,
  paramGrid,
  scoreResult,
  seededShuffle,
  sweepCombinations,
  type Score,
} from "@/app/lib/agentBacktest";
import { buildAgentDeployment } from "@/app/lib/tradingAgent";
import { cliArgs, coverage, datasetFor, loadBars } from "./backtestData";

const REVIEW_URL = "https://www.icodeforbananas.com/api/trading/review?fill_days=1";
/** Most combinations tried per candidate; the grid is coarsened to fit. */
const MAX_COMBOS = 400;
/** Share of a setting's grid neighbours that must pass too. */
const MIN_NEIGHBOUR_PASS = 0.5;

const list = (v: string | undefined) => (v ? v.split(",").map((s) => s.trim()).filter(Boolean) : null);

async function liveSymbols(): Promise<{ enabled: Set<string>; ids: Set<string> }> {
  const res = await fetch(REVIEW_URL);
  if (!res.ok) throw new Error(`Couldn't read live deployments (${res.status}); pass --offline to search anyway`);
  const data = (await res.json()) as { deployments: { id: string; symbol: string; status: string }[] };
  return {
    enabled: new Set(data.deployments.filter((d) => d.status === "enabled").map((d) => d.symbol)),
    ids: new Set(data.deployments.map((d) => d.id)),
  };
}

interface Find {
  strategy: string;
  symbol: string;
  interval: string;
  shorts: boolean;
  dataset: string;
  score: Score;
  neighboursPassing: string;
  deploy: Record<string, unknown>;
}

async function main() {
  const a = cliArgs();
  const want = Math.max(1, Number(a.want ?? 1));
  const deadline = Date.now() + Math.max(1, Number(a.minutes ?? 15)) * 60_000;
  const basePoints = Math.max(2, Number(a.points ?? 4));
  const today = new Date().toISOString().slice(0, 10);
  const seed = Number(a.seed ?? Number(today.replace(/-/g, "")));

  const live = a.offline ? { enabled: new Set<string>(), ids: new Set<string>() } : await liveSymbols();
  const exclude = new Set([...(list(a.exclude) ?? []).map((s) => s.toUpperCase()), ...live.enabled]);
  const strategies = list(a.strategies) ?? Object.keys(AVAILABLE_STRATEGIES);
  const intervals = list(a.intervals) ?? ["15min", "30min", "1h", "1d"];
  const sides = a.shorts === "true" ? [true] : a.shorts === "false" ? [false] : [false, true];
  const cover = coverage();
  const symbols = (list(a.symbols)?.map((s) => s.toUpperCase()) ?? Object.keys(cover)).filter((s) => !exclude.has(s));

  const tasks = seededShuffle(
    strategies.flatMap((strategy) =>
      symbols.flatMap((symbol) =>
        intervals.filter((iv) => cover[symbol]?.some((c) => c.interval === iv)).map((interval) => ({ strategy, symbol, interval })),
      ),
    ),
    seed,
  );

  const finds: Find[] = [];
  const usedSymbols = new Set<string>();
  let tried = 0;
  let combosRun = 0;
  const nearMisses: { candidate: string; failures: string[] }[] = [];

  for (const t of tasks) {
    if (finds.length >= want || Date.now() > deadline) break;
    if (usedSymbols.has(t.symbol)) continue;
    const strategy = AVAILABLE_STRATEGIES[t.strategy];
    const file = datasetFor(t.symbol, t.interval);
    if (!strategy || !file) continue;
    tried++;

    let points = basePoints;
    let grid = paramGrid(strategy.parameters ?? [], points);
    while (gridSize(grid) > MAX_COMBOS && points > 2) grid = paramGrid(strategy.parameters ?? [], --points);
    if (gridSize(grid) > MAX_COMBOS) continue;
    const combos = sweepCombinations({}, grid);

    const bars = loadBars(file);
    if (bars.length < 300) continue;
    const req = deriveRequiredIndicators(strategy.id, combos);
    const indicators = calculateIndicatorsWithParams(bars, req.requiredEMAs, req.requiredSMAs, req.requiredMACDs, req.requiredDonchianPeriods);

    for (const shorts of sides) {
      const scores = combos.map((params) => scoreResult(runBacktestWithParams(indicators, strategy, params, INITIAL_CAPITAL, LIVE_SIZING, shorts)));
      combosRun += combos.length;
      const passed = new Set(scores.filter((s) => barFailures(s, !shorts).length === 0).map((s) => comboKey(s.params)));
      const ranked = scores.slice().sort((x, y) => y.inSamplePct - x.inSamplePct);
      const best = ranked.find((s) => {
        if (!passed.has(comboKey(s.params))) return false;
        const n = neighbourKeys(s.params, grid);
        return n.length === 0 || n.filter((k) => passed.has(k)).length / n.length >= MIN_NEIGHBOUR_PASS;
      });
      if (!best) {
        const top = ranked[0];
        if (top) nearMisses.push({ candidate: `${t.strategy} ${t.symbol} ${t.interval} ${shorts ? "long/short" : "long only"}`, failures: barFailures(top, !shorts) });
        continue;
      }
      const deploy = { strategy_id: t.strategy, symbol: t.symbol, interval: t.interval, params: best.params, enable_shorts: shorts };
      const built = buildAgentDeployment(deploy);
      if ("errors" in built) {
        nearMisses.push({ candidate: `${t.strategy} ${t.symbol} ${t.interval}`, failures: built.errors });
        continue;
      }
      const n = neighbourKeys(best.params, grid);
      finds.push({
        strategy: t.strategy,
        symbol: t.symbol,
        interval: t.interval,
        shorts,
        dataset: file.file,
        score: best,
        neighboursPassing: n.length ? `${n.filter((k) => passed.has(k)).length}/${n.length}` : "no neighbours",
        deploy: { ...deploy, backtest: { ...best, dataset: file.file, searchedOn: today } },
      });
      usedSymbols.add(t.symbol);
      break;
    }
  }

  console.log(
    JSON.stringify(
      {
        searched: { candidates: tried, of: tasks.length, backtests: combosRun, seed, stoppedBy: finds.length >= want ? "found enough" : Date.now() > deadline ? "time" : "ran out of candidates" },
        skippedSymbols: [...exclude],
        finds,
        nearMisses: finds.length ? [] : nearMisses.slice(-10),
      },
      null,
      1,
    ),
  );
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
