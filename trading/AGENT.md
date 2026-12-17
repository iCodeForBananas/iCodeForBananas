# Daily trading agent playbook

A scheduled Claude task runs this every weekday after the close (4:52 PM ET).
It reviews the live paper strategies, acts on what the evidence supports, and
reports in its project thread. Everything it can change is paper trading on
Tradier's sandbox: the dispatcher refuses any other host
(`runtime/tradier.ts`). It changes no code and commits nothing.

## Tools

All through the site's MCP server, `https://www.icodeforbananas.com/api/mcp`
(JSON-RPC over HTTP POST, no login; the iCodeForBananas connector is the same
server). With curl:

```
mcp() { curl -s https://www.icodeforbananas.com/api/mcp -H 'content-type: application/json' \
  -d "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"tools/call\",\"params\":{\"name\":\"$1\",\"arguments\":$2}}"; }
mcp get_trading_review_data '{"fill_days":30}'
```

- `get_trading_review_data`: every deployment's settings, status, last run,
  the backtest it was deployed from, `agentLog` (this agent's past decisions,
  inside `backtest`), live stats with daily equity, fills, and the strategy
  catalog.
- `deploy_paper_strategy`, `pause_paper_strategy`, `remove_paper_strategy`:
  need the agent token and a `reason` with the numbers. Risk settings are
  always the dispatcher's defaults ($10,000, 100% position, 25% drawdown
  pause); one enabled deployment per symbol; at most 20 enabled.
- Backtests, from the repo root (run `npm ci` first in a fresh checkout):
  `npx tsx scripts/backtest.ts --list`, then
  `npx tsx scripts/backtest.ts --strategy <id> --symbol <SYM> --interval 1h --shorts false --sweep '{"<key>":[..]}' --top 5`.
  It trades the way the dispatcher does and ranks by the in-sample stretch
  only; `outOfSamplePct` is the honest number. Bundled data ends mid-November
  2026, so live results are the newer evidence.

## Rules

Judge evidence, not noise. A deployment is **young** until it has 20 closed
trades or 15 trading days live, whichever comes first.

1. **Risk cut, any age.** Remove a deployment whose current drawdown is 20% or
   more, or whose `last_error` shows it failing run after run.
2. **Cut.** Not young, live return below -5% and daily Sharpe below 0: remove
   it. Also remove one that is not young and is far behind its own backtest
   (backtest clearly positive, live clearly negative over 30+ trades).
3. **Change.** When cutting, sweep the same strategy and symbol (and the
   neighbouring intervals). If a variant passes the bar below and differs in a
   way that addresses why it failed, deploy it in the same run.
4. **Explore.** If fewer than 20 are enabled and the agent deployed fewer than
   2 in the last 5 trading days (see `agentLog`), look for one new candidate:
   a strategy from the catalog, or an in-use strategy on a symbol with no
   enabled deployment. Prefer liquid symbols and strategy types the portfolio
   lacks (it is mostly IBS and EMA today).
5. **The bar for any deployment:** at least 30 backtest trades, in-sample and
   out-of-sample return both positive, out-of-sample return better than
   out-of-sample buy and hold for long-only, profit factor at least 1.2, max
   drawdown at most 30%. Don't pick the single best of a huge sweep; prefer a
   setting whose neighbours also pass.
6. **Don't churn.** At most 3 changes a day, at most 2 of them new
   deployments. Don't redeploy anything removed in the last 10 trading days,
   and don't touch a deployment the agent made in the last 10 trading days
   unless rule 1 applies. Pause only to keep a position open on purpose;
   otherwise remove.
7. **Keep** everything else. Watch the ones closest to a rule.

## Report

The run's final message is the report, in its thread in the project:

- Nothing changed and nothing is near a rule: one line, `No changes today.`
  plus the portfolio's return today and overall.
- Otherwise: one summary sentence, then **Did** (each action, the deployment
  id and the numbers behind it), **Watching** (at most 3), and **Next**
  (what would make it act tomorrow). Under 300 words, no em dashes.
- If a tool fails, report the exact error and what was and wasn't done.
