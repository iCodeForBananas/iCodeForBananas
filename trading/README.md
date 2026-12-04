# Tradier paper trading (CDK)

One CDK stack, `TradierTrading`, that paper-trades strategies from
`app/strategies` against the **Tradier sandbox**. Every strategy runs on one
Lambda, `tradier-dispatcher`, from the list in Supabase
(`public.strategy_deployments`): deploy one from the backtester, and it trades
from its next bar. No CDK deploy.

The dispatcher runs the **same code the backtester runs**: the strategy's own
`handler` from `app/strategies/<id>.ts` and the indicators from
`calculateIndicatorsWithParams` in `app/lib/backtest-engine.ts`, bundled in by
esbuild. Change a strategy's code, `npx cdk deploy`, and live trading changes
with it.

## Deploy from the backtester (no CDK deploy)

The quickest way: in `/algo-backtest`, pick a result and press **Deploy
strategy**. The dialog fills every setting from the run that produced the
result (the same values the Lambda prompt would write), leaves blank anything
the run can't tell (risk-based sizing, say) for you to fill in, and saves one
row to `public.strategy_deployments`
([`supabase/migrations/20261123000000_strategy_deployments.sql`](../supabase/migrations/20261123000000_strategy_deployments.sql)).
Manage them at `/strategy-deployments` or from a deployment's panel on the
`/trading-leaderboard`: pause, resume, remove. Pausing leaves any position
open. Removing closes it: the API turns the deployment off and sets
`teardown_requested_at`; on each tick the dispatcher (`runtime/teardown.ts`)
cancels its working orders, closes its position at market while the market
is open, and once it's flat deletes the row
(`finish_strategy_deployment_teardown`). When another enabled deployment
trades the same symbol, only the shares this one's state holds are closed.
Teardown is part of the dispatcher, so it needs the stack deployed
(`npx cdk deploy`) after this change.

One Lambda in this stack, `tradier-dispatcher`
([`runtime/dispatch.ts`](runtime/dispatch.ts)), runs all of them. EventBridge
Scheduler invokes it every 5 minutes, 09:00-16:55 ET on weekdays. Each tick it
reads the enabled rows from the Amplify backend (through
`strategy_deployments_to_run`, signed with its own role), keeps the ones a bar just became available
for (`isDue`: 15 minutes after an intraday bar's close, 16:30 ET for daily),
and runs each through `runDeployment`, the same run the per-deployment
Lambdas do, in parallel. It bundles every strategy in `app/strategies`, so
deploying a strategy is a database write; only a **new or changed strategy
file** needs `npx cdk deploy` to reach it. Each run's outcome is written back
to its row (`last_run_at`, `last_action`, `last_reason`, `last_error`).

- Intervals: 5min, 15min, 30min, 1h, 1d (nothing finer than the tick).
- Same rules as `deployments.ts`, checked by the API and again by the
  dispatcher: a known strategy and parameters, one enabled deployment per
  symbol across both kinds, and no id a code deployment already uses.
- State lives in its own table, `tradier-trading-app-state`. Ids are built
  the same way, so they show on the leaderboard like the others.
- Only trading operators (`public.trading_operators`) can see or write rows.
- Pausing or removing never touches Tradier: flatten an open position there.

Check one by hand: invoke `tradier-dispatcher` with
`{"dryRun": true, "evaluateLatest": true, "ids": ["<id>"]}` and read its log.

## Add a strategy in code (the old way)

[`deployments.ts`](deployments.ts) is empty: its 19 entries moved to
`strategy_deployments` on 2026-11-24, with their state copied from
`tradier-trading-state` to `tradier-trading-app-state`. An entry there still
gets its own Lambda and schedule, as below, and while it's enabled the
dispatcher refuses any deployment on its symbol.

1. Add an entry to `DEPLOYMENTS` in [`deployments.ts`](deployments.ts):

   ```ts
   {
     strategyId: 'rsi2',         // a key of AVAILABLE_STRATEGIES
     symbol: 'SPY',
     interval: '5min',           // 1min | 5min | 15min | 30min (30min is aggregated from 15min)
     params: { oversold: 10 },   // on top of the strategy's defaults
     // startingEquity: 10_000   // the default: its own $10,000, not a share of the account
   }
   ```

   The id, and so the Lambda's name, comes from the settings:
   `tradier-<strategy>-<symbol>-<interval>-<param values>-<ls|l>`, e.g.
   `tradier-rsi2-spy-5m-10-<...>-l` (booleans are y/n; names over 64
   characters end in a hash). Every field and default is in
   [`runtime/config.ts`](runtime/config.ts).
   Synth refuses an unknown strategy or parameter, two **enabled** deployments
   on one symbol (one account holds one net position per symbol), or a
   `startingEquity` that isn't positive.
2. Deploy and check it:

   ```
   cd trading
   npx cdk diff
   npx cdk deploy
   npm run dry-run -- --latest            # or pass deployment ids
   ```

To pause one, set `enabled: false` and deploy (its schedule is disabled; the
Lambda stays). Changing a setting changes the id, so it's a new deployment
with fresh state and the old one is removed. To remove one, flatten its
position in Tradier first (or let a replacement adopt it), then delete or
change the entry and deploy.

## What runs, every bar close

Intraday bars are **regular-session only** (09:30-16:00 ET), because that is
all the backtest data holds, and they are counted from the 09:30 open the way
the backtest data's are: 30-minute bars at 09:30, 10:00, ...; hourly bars at
09:30, 10:30, ... 14:30, then a shorter 15:30-16:00 bar. Tradier serves
timesales only at 1, 5 and 15 minutes, so 30-minute and hourly bars are built
from 15-minute ones (`aggregateBars` in `runtime/market.ts`).

Tradier's sandbox delays market data by 15 minutes (`DATA_DELAY_MS` in
`runtime/config.ts`), so intraday runs fire 15 minutes after each bar closes,
weekdays through 16:15 ET (EventBridge Scheduler, America/New_York), and act
on that bar. Anything newer in the response is ignored as possibly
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
`Errors` metric drives each deployment's errors alarm. Dry runs never publish
metrics.

## Live stats: the public page

After each processed bar a Lambda also reports its equity to the Amplify backend, for the
public [`/trading-leaderboard`](../app/trading-leaderboard) page: every live deployment
scaled to start at $10,000 on its first report, no AWS sign-in needed. The report
runs after the state write, is capped at 4 seconds and is never fatal; a failure
only adds `equityReported: false` and `equityReportError` to the run's log line.

The Lambdas call the backend's Data API (`runtime/backend.ts`) signed with
their own role (SigV4, `amplifygen3:Connect`), which runs them as
`service_role`, the only role granted `report_trading_equity` and the other
trading functions ([`migrations/20261201000000_initial_schema.sql`](../migrations/20261201000000_initial_schema.sql)).
No secret: the stack takes the backend's URL from `AMPLIFY_BACKEND_URL` at
deploy time (`AMPLIFY_BACKEND_URL=https://... npx cdk deploy`), and grants
`amplifygen3:Connect` on the production branches of `AMPLIFY_APP_NAME`
(override with `AMPLIFY_BACKEND_BRANCH_ARN`; `AMPLIFY_BACKEND_REGION` if the
backend isn't in the stack's region).

### Fills

Every fill is also appended to `public.trading_fills`
([`supabase/migrations/20261117000000_trading_fills.sql`](../supabase/migrations/20261117000000_trading_fills.sql)),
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
| Ship strategy code or stack changes | `cd trading && AMPLIFY_BACKEND_URL=https://... npx cdk deploy` (`npx cdk diff` first) |
| Dry-run every deployment | `npm run dry-run -- --latest` (or pass deployment ids) |
| Backfill missed fills | `npm run backfill-fills`, then apply its `fills.sql` |
| Pause everything | `aws scheduler update-schedule` the `tradier-dispatcher` schedule with `--state DISABLED`, or pause each one at `/strategy-deployments` |
| Tear down | flatten positions in Tradier, then `npx cdk destroy`. The state table is retained; delete it by hand if you mean to. |

The Tradier secret (`TRADIER_SECRET_NAME` in `deployments.ts`, JSON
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
