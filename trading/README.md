# Tradier paper trading (CDK)

One CDK stack, `TradierTrading`, that paper-trades strategies from
`app/strategies` against the **Tradier sandbox**. Every strategy runs on one
Lambda, `tradier-dispatcher`, from the list in the site's Amplify backend
(`public.strategy_deployments`): deploy one from the backtester, and it trades
from its next bar; remove it and it closes its position. No CDK deploy.

The dispatcher runs the **same code the backtester runs**: the strategy's own
`handler` from `app/strategies/<id>.ts` and the indicators from
`calculateIndicatorsWithParams` in `app/lib/backtest-engine.ts`, bundled in by
esbuild. Change a strategy's code, `npx cdk deploy`, and live trading changes
with it.

## Deploy a strategy (no CDK deploy)

In `/algo-backtest`, pick a result and press **Deploy
strategy**. The dialog fills every setting from the run that produced the
result, leaves blank anything
the run can't tell (risk-based sizing, say) for you to fill in, and saves one
row to `public.strategy_deployments`
([`migrations/20261201000000_initial_schema.sql`](../migrations/20261201000000_initial_schema.sql)).
Manage them at `/strategy-deployments` or from a deployment's panel on the
`/trading-leaderboard`: pause, resume, remove. Pausing leaves any position
open. Removing closes it: the API turns the deployment off and sets
`teardown_requested_at`; on each tick the dispatcher (`runtime/teardown.ts`)
cancels its working orders, closes its position at market while the market
is open, and once it's flat deletes the row
(`finish_strategy_deployment_teardown`). When another enabled deployment
trades the same symbol, only the shares this one's state holds are closed.

One Lambda in this stack, `tradier-dispatcher`
([`runtime/dispatch.ts`](runtime/dispatch.ts)), runs all of them. EventBridge
Scheduler invokes it every 5 minutes, 09:00-16:55 ET on weekdays. Each tick it
reads the enabled rows from the Amplify backend (through
`strategy_deployments_to_run`, signed with its own role), keeps the ones a bar just became available
for (`isDue`: 15 minutes after an intraday bar's close, 16:30 ET for daily),
and runs each through `runDeployment`, in parallel. It bundles every strategy in `app/strategies`, so
deploying a strategy is a database write; only a **new or changed strategy
file** needs `npx cdk deploy` to reach it. Each run's outcome is written back
to its row (`last_run_at`, `last_action`, `last_reason`, `last_error`).

- Intervals: 5min, 15min, 30min, 1h, 1d (nothing finer than the tick).
- Checked by the API and again by the dispatcher
  (`validateAppDeployment` in `runtime/app-deployments.ts`): a known strategy
  and parameters, and one enabled deployment per symbol (one account holds one
  net position per symbol). Every field and default is in
  [`runtime/config.ts`](runtime/config.ts).
- The id comes from the settings,
  `<strategy>-<symbol>-<interval>-<param values>-<ls|l>`, so deploying the same
  settings again resumes that deployment and its state.
- State lives in the site's Postgres, `public.trading_deployment_state`, one
  row per deployment id
  ([`migrations/20261204000000_trading_deployment_state.sql`](../migrations/20261204000000_trading_deployment_state.sql)),
  read and written through `load_trading_state` and `save_trading_state`
  ([`runtime/state-store.ts`](runtime/state-store.ts)). A save for a bar
  already written, or an earlier one, is refused. It used to live in the
  DynamoDB table `tradier-trading-app-state`: a deployment with no row in
  Postgres yet is read from there once, and saves to Postgres from then on.
  The table stays, read-only.
- Only trading operators (`public.trading_operators`) can see or write rows.
- Pausing or removing never touches Tradier: flatten an open position there.

Check one by hand: invoke `tradier-dispatcher` with
`{"dryRun": true, "evaluateLatest": true, "ids": ["<id>"]}` and read its log.

## History

Until 2026-11-24 each strategy had its own Lambda and schedule, from a list in
`trading/deployments.ts`. They moved to the dispatcher, state included, and
that code is gone. Their log groups (`/aws/lambda/tradier-<id>`) and state
table (`tradier-trading-state`) were retained; `npm run backfill-fills` still
reads those logs.

## What runs, every bar close

Intraday bars are **regular-session only** (09:30-16:00 ET), because that is
all the backtest data holds, and they are counted from the 09:30 open the way
the backtest data's are: 30-minute bars at 09:30, 10:00, ...; hourly bars at
09:30, 10:30, ... 14:30, then a shorter 15:30-16:00 bar. Tradier serves
timesales only at 1, 5 and 15 minutes, so 30-minute and hourly bars are built
from 15-minute ones (`aggregateBars` in `runtime/market.ts`).

Tradier's sandbox delays market data by 15 minutes (`DATA_DELAY_MS` in
`runtime/config.ts`), so intraday runs fire 15 minutes after each bar closes,
weekdays through 16:15 ET (the dispatcher's 5-minute tick picks them up), and
act on that bar. Anything newer in the response is ignored as possibly
incomplete. Fills therefore land about 15 minutes after the backtest's would.
Daily deployments run at 16:30 ET.

Tradier keeps about 40 days of 15-minute timesales, about 27 sessions: at
most about 700 15-minute, 350 30-minute or 190 hourly regular-session bars.
`minBars` has to fit inside that.

1. Reconcile with Tradier (Tradier wins): resolve the pending order, adopt
   Tradier's position on a mismatch, and skip trading the bar on any mismatch
   or unknown open order.
2. Fetch the same fixed window of `timesales`, drop invalid, duplicate,
   still-forming and outside-the-session bars, and skip unless the bar that
   became available is there, the run started within 2 minutes of that, and there are
   at least `minBars` bars.
3. Indicators from the engine, signal from the strategy. Exit first; otherwise
   enter when flat (never both on one bar), sized at `positionSizePct` of the
   deployment's equity, subject to the daily loss limit and the drawdown pause.
   The drawdown limit is checked last and closes the position when it trips.
4. Market orders only when Tradier's clock is `open` and the bar closed in
   the regular session. With the 15-minute data delay the day's last bars
   (closing 15:45 and 16:00) arrive after the close, so their signals are
   logged, not traded: Tradier wants a limit price outside market hours. An
   order POST is never retried.
5. One conditional state write, and one JSON log line with metrics.

**Deployment equity** = its `startingEquity` ($10,000 for every deployment) +
its realized P&L + open P&L at the bar's close. The Tradier account's balance
never enters into it: each deployment trades as if it had its own $10,000
account, so they compare directly. Sizing, the daily loss limit and the
drawdown limit all use it. The sandbox account only has to be big enough to
carry every deployment's position at once.

Deployments used to start on a share of the account (`allocationPct`). On its
next run, one that did is rebased to its `startingEquity`: realized P&L, the
day's start and the drawdown peak are scaled by the same factor, so its percent
return carries over. An open position keeps its share count until it closes.

## Metrics

Each run's log line is in CloudWatch [Embedded Metric
Format](https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Embedded_Metric_Format.html):
the Lambda writes no extra API calls, and CloudWatch extracts the metrics under
namespace `TradierTrading`, dimension `Deployment`. The full list is in
[`runtime/metrics.ts`](runtime/metrics.ts): equity, realized/open/today P&L,
drawdown %, position, signal, orders, fills, trades closed, winners, skips,
stale-data skips, reconciliation mismatches, errors and bar lag. The
`tradier-dispatcher-errors` alarm fires when the Lambda itself fails (it
couldn't read its deployments). Dry runs never publish metrics.

## Live stats: the public page

After each processed bar the dispatcher also reports its equity to the Amplify backend, for the
public [`/trading-leaderboard`](../app/trading-leaderboard) page: every live deployment
scaled to start at $10,000 on its first report, no AWS sign-in needed. The report
runs after the state write, is capped at 4 seconds and is never fatal; a failure
only adds `equityReported: false` and `equityReportError` to the run's log line.

The dispatcher calls the backend's Data API (`runtime/backend.ts`) signed with
its own role (SigV4, `amplifygen3:Connect`), which runs it as
`service_role`, the only role granted `report_trading_equity` and the other
trading functions ([`migrations/20261201000000_initial_schema.sql`](../migrations/20261201000000_initial_schema.sql)).
No secret: the backend's URL and region are `AMPLIFY_BACKEND_URL` and
`AMPLIFY_BACKEND_REGION` in [`settings.ts`](settings.ts), and the stack
grants `amplifygen3:Connect` on the production branches of `AMPLIFY_APP_NAME`
(environment variables of the same names, and `AMPLIFY_BACKEND_BRANCH_ARN`,
override them at deploy time).

### Fills

Every fill is also appended to `public.trading_fills`
([`migrations/20261201000000_initial_schema.sql`](../migrations/20261201000000_initial_schema.sql)),
one row per Tradier order, through `report_trading_fill`, signed the same way.
A row has the order (side, shares, price, fill and placement times, the
signal's reason), the P&L it realized, and the deployment's state right after
it: position, realized P&L, trade counters, and equity with any rest of the
position marked at the fill price. The table is append-only: a repeat report of
an order is ignored, and a trigger refuses UPDATE and DELETE.

Fills are written after the state, before the bar's equity snapshot, and on
the same terms: capped, never fatal, `fillsReported` and `fillReportErrors` in
the log line. The line also carries the `fills` themselves, so a failed write
can be recovered:

```
npm run backfill-fills            # writes fills.sql, fills.json, report.json to a temp dir
```

It reads each deployment's log for the fills and the runtime's own accounting,
and Tradier's order history (through a Lambda invoked with
`{"orderHistory": true}`, read-only, so the token never leaves AWS) for exact
fill times. Apply `fills.sql` as the table owner; it skips orders already there.

The trades sit on top of the mark-to-market curve in
`trading_equity_snapshots` (one row per processed bar), which is what shows a
drawdown inside a trade.

## Operations

| | |
|---|---|
| Deploy a strategy | `/algo-backtest`, pick a result, **Deploy strategy** |
| Pause, resume, remove one | `/strategy-deployments` |
| Ship strategy code or stack changes | `cd trading && npx cdk deploy` (`npx cdk diff` first) |
| Dry-run every deployment | `npm run dry-run -- --latest` (or pass deployment ids) |
| Backfill missed fills | `npm run backfill-fills`, then apply its `fills.sql` |
| Pause everything | `aws scheduler update-schedule` the `tradier-dispatcher` schedule with `--state DISABLED`, or pause each one at `/strategy-deployments` |
| Tear down | flatten positions in Tradier, then `npx cdk destroy`. The old DynamoDB state table is retained; delete it by hand once every deployment has saved to Postgres. |

The Tradier secret (`TRADIER_SECRET_NAME` in `settings.ts`, JSON
`{"accessToken": "...", "accountId": "VA..."}`) lives outside the stack, so
deploys and `cdk destroy` never touch it. To change the credentials:

```
aws secretsmanager put-secret-value --secret-id <name> --secret-string file://creds.json
```

The base URL is hardcoded to `https://sandbox.tradier.com/v1` and checked on
every request; nothing can point it at live trading.

## Tests

`npm test` at the repo root runs `runtime/*.test.ts`: the whole run against a
fake Tradier and store (entries, exits, shorts, stale data, reconciliation,
pending and rejected orders, drawdown, daily loss, dry run, errors), config
validation, metrics, and that the series is identical to the engine's.
`npm run typecheck` here type-checks the stack, the runtime and the `app/` code
it bundles (the root `tsconfig.json` excludes `trading/` so the Next build
never needs the CDK packages).

## Daily trading agent

A scheduled Claude task runs six times a day (every 4 hours) and keeps the
paper portfolio evolving on its own: it cuts what isn't working, backtests
variants and new candidates, deploys the ones that pass, and reports in its
project thread with a full report every run (each strategy reviewed, plus
the backtests and search it ran). Its rules are in
[`AGENT.md`](AGENT.md). It needs no AWS access; everything goes through the
site:

- `get_trading_review_data` (MCP, `/api/mcp`) or `GET /api/trading/review`:
  every deployment's settings, last run, deploy-time backtest, the agent's
  past decisions (`agentLog`), live stats with daily equity, fills
  (`?fill_days=30`), and the strategy catalog (`app/lib/tradingReview.ts`).
- `deploy_paper_strategy`, `pause_paper_strategy`, `remove_paper_strategy`
  (MCP, token): the same writes the backtester and Deployments page make,
  with the dispatcher's default risk and a cap of 20 enabled
  (`app/lib/tradingAgent.ts`).
- `scripts/backtest.ts`: the backtester from the command line, trading the
  way the dispatcher does, with an out-of-sample split.
- `scripts/find-strategy.ts`: searches strategies, symbols and intervals
  until a setting clears the deploy bar and its neighbours mostly do too.
- `send_trading_review` (MCP, token): emails a review through SES to the
  owner only (`app/lib/tradingReviewEmail.ts`). Unused by default.

Setup, once, in the Amplify app's environment and SES:

1. Set `TRADING_AGENT_TOKEN` (or `TRADING_REVIEW_EMAIL_TOKEN`, which production
   uses) to a long random string; the scheduled task passes it. Unset, every
   token-gated tool refuses.
2. Optional: `TRADING_REVIEW_EMAIL_TO` (default the owner's address),
   `TRADING_REVIEW_EMAIL_FROM` (default the recipient), `SES_REGION`
   (default `us-east-1`).
3. Verify the sender address in SES in that region.
4. Production runs in Amplify's SCOPED mode, whose per-deployment session
   policy leaves SES out, so the compute role can't send. Create an IAM user
   allowed only `ses:SendEmail` on the sender identity, and set its key as
   sensitive variables `SES_ACCESS_KEY_ID` and `SES_SECRET_ACCESS_KEY`.
