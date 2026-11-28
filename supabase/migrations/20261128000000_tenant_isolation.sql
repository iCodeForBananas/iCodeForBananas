-- Tenant isolation: each account sees only its own workouts, its own trading
-- results and its own strategy deployments. Until now this project had one
-- user, so several reads were left open to anyone, and with sign-up open a
-- new account saw (and could change) the owner's data.
--
-- 9d9c360a-9c84-4afb-9fc8-fbbe3cd766ae is the owner (OWNER_USER_ID in
-- app/api/mcp/route.ts). Every row that has no owner today is theirs.

-- ── workout_logs ────────────────────────────────────────────────────────────
-- "Public read" let anyone read every log. The "Auth insert/update/delete"
-- policies predate the per-user ones and only checked that the caller was
-- signed in, so any account could write, edit or delete anyone's logs; RLS
-- ORs permissive policies, so they overrode the per-user ones entirely.
drop policy if exists "Public read" on public.workout_logs;
drop policy if exists "Auth insert" on public.workout_logs;
drop policy if exists "Auth update" on public.workout_logs;
drop policy if exists "Auth delete" on public.workout_logs;

-- Rows logged before workout_logs had a user_id.
update public.workout_logs set user_id = '9d9c360a-9c84-4afb-9fc8-fbbe3cd766ae' where user_id is null;
alter table public.workout_logs alter column user_id set not null;

drop policy if exists "Users can read their own logs" on public.workout_logs;
create policy "Users can read their own logs" on public.workout_logs
  for select using (auth.uid() = user_id);
drop policy if exists "Users can update their own logs" on public.workout_logs;
create policy "Users can update their own logs" on public.workout_logs
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- "Users can insert their own logs" and "Users can delete their own logs"
-- already check auth.uid() = user_id and stay as they are.

-- ── trading_equity_snapshots, trading_fills ─────────────────────────────────
-- Both were "Public read" and had no owner. A row's owner is its deployment's
-- (strategy_deployments.user_id), stored on the row itself so the history
-- keeps its owner after a teardown deletes the deployment.
alter table public.trading_equity_snapshots add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.trading_fills add column if not exists user_id uuid references auth.users(id) on delete cascade;

update public.trading_equity_snapshots s
set user_id = coalesce(d.user_id, '9d9c360a-9c84-4afb-9fc8-fbbe3cd766ae')
from (select distinct deployment_id from public.trading_equity_snapshots) x
left join public.strategy_deployments d on d.id = x.deployment_id
where s.deployment_id = x.deployment_id and s.user_id is null;

-- trading_fills is append-only by trigger; let this one backfill through.
alter table public.trading_fills disable trigger trading_fills_append_only;
update public.trading_fills f
set user_id = coalesce(d.user_id, '9d9c360a-9c84-4afb-9fc8-fbbe3cd766ae')
from (select distinct deployment_id from public.trading_fills) x
left join public.strategy_deployments d on d.id = x.deployment_id
where f.deployment_id = x.deployment_id and f.user_id is null;
alter table public.trading_fills enable trigger trading_fills_append_only;

-- The reporters (report_trading_equity, report_trading_fill) don't know the
-- owner; stamp it on insert from the deployment, or failing that from the
-- deployment's earlier rows (a report that lands after its teardown).
create or replace function public.trading_stamp_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.user_id is null then
    select d.user_id into new.user_id from public.strategy_deployments d where d.id = new.deployment_id;
  end if;
  if new.user_id is null then
    select s.user_id into new.user_id from public.trading_equity_snapshots s
    where s.deployment_id = new.deployment_id and s.user_id is not null limit 1;
  end if;
  return new;
end;
$$;
revoke all on function public.trading_stamp_owner() from public, anon, authenticated;

drop trigger if exists trading_equity_snapshots_owner on public.trading_equity_snapshots;
create trigger trading_equity_snapshots_owner before insert on public.trading_equity_snapshots
  for each row execute function public.trading_stamp_owner();
drop trigger if exists trading_fills_owner on public.trading_fills;
create trigger trading_fills_owner before insert on public.trading_fills
  for each row execute function public.trading_stamp_owner();

create index if not exists trading_equity_snapshots_user_id on public.trading_equity_snapshots (user_id);
create index if not exists trading_fills_user_id on public.trading_fills (user_id);

drop policy if exists "Public read" on public.trading_equity_snapshots;
create policy "Owners read their snapshots" on public.trading_equity_snapshots
  for select to authenticated using (user_id = auth.uid());
revoke select on public.trading_equity_snapshots from anon;

drop policy if exists "Public read" on public.trading_fills;
create policy "Owners read their fills" on public.trading_fills
  for select to authenticated using (user_id = auth.uid());
revoke select on public.trading_fills from anon;

-- ── Leaderboard functions ───────────────────────────────────────────────────
-- Both run as the caller, so RLS above already limits a signed-in caller to
-- their own rows. p_user_id is for the service role, which bypasses RLS (the
-- MCP server): it names whose rows to read. Without it, the caller's own.
drop function if exists public.trading_equity_curves();
create function public.trading_equity_curves(p_user_id uuid default null)
returns table (
  deployment_id text, strategy_id text, symbol text, bar_interval text,
  starting_at timestamptz, starting_equity double precision,
  starting_trades_closed integer, starting_winning_trades integer,
  latest_at timestamptz, position_shares double precision,
  trades_closed integer, winning_trades integer, points jsonb
)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select s.* from public.trading_equity_snapshots s
    where s.user_id = coalesce(p_user_id, auth.uid())
  ),
  live as (
    select s.deployment_id, min(s.bar_time) as first_at, max(s.bar_time) as last_at
    from mine s
    group by s.deployment_id
    having max(s.bar_time) > now() - interval '7 days'
  ),
  span as (
    select case
      when max(last_at) - min(first_at) <= interval '21 days' then null
      when max(last_at) - min(first_at) <= interval '180 days' then interval '1 hour'
      else interval '1 day'
    end as bucket
    from live
  ),
  sampled as (
    select distinct on (s.deployment_id, coalesce(date_bin(span.bucket, s.bar_time, timestamptz '2000-01-01 07:00+00'), s.bar_time))
      s.deployment_id, s.bar_time, s.equity
    from mine s
    join live on live.deployment_id = s.deployment_id
    cross join span
    order by s.deployment_id, coalesce(date_bin(span.bucket, s.bar_time, timestamptz '2000-01-01 07:00+00'), s.bar_time), s.bar_time desc
  ),
  curves as (
    select s.deployment_id,
      jsonb_agg(jsonb_build_array((extract(epoch from s.bar_time) * 1000)::bigint, s.equity) order by s.bar_time) as points
    from sampled s
    group by s.deployment_id
  )
  select l.deployment_id, z.strategy_id, z.symbol, z.bar_interval,
    l.first_at, f.equity, f.trades_closed, f.winning_trades,
    l.last_at, z.position_shares, z.trades_closed, z.winning_trades,
    c.points
  from live l
  join curves c on c.deployment_id = l.deployment_id
  join mine f on f.deployment_id = l.deployment_id and f.bar_time = l.first_at
  join mine z on z.deployment_id = l.deployment_id and z.bar_time = l.last_at
  order by l.deployment_id;
$$;
revoke all on function public.trading_equity_curves(uuid) from public, anon;
grant execute on function public.trading_equity_curves(uuid) to authenticated, service_role;

drop function if exists public.trading_trade_ledger();
create function public.trading_trade_ledger(p_user_id uuid default null)
returns table (deployment_id text, bars integer, bars_in_position integer, trades jsonb)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select s.* from public.trading_equity_snapshots s
    where s.user_id = coalesce(p_user_id, auth.uid())
  ),
  live as (
    select s.deployment_id
    from mine s
    group by s.deployment_id
    having max(s.bar_time) > now() - interval '7 days'
  ),
  steps as (
    select s.deployment_id, s.bar_time, s.position_shares,
      s.trades_closed - lag(s.trades_closed) over w as closed,
      s.winning_trades - lag(s.winning_trades) over w as won,
      s.realized_pnl - lag(s.realized_pnl) over w as pnl,
      lag(s.equity - s.unrealized_pnl) over w as base
    from mine s
    join live l on l.deployment_id = s.deployment_id
    window w as (partition by s.deployment_id order by s.bar_time)
  )
  select st.deployment_id,
    count(*)::integer as bars,
    (count(*) filter (where st.position_shares <> 0))::integer as bars_in_position,
    coalesce(
      jsonb_agg(
        jsonb_build_array((extract(epoch from st.bar_time) * 1000)::bigint, st.closed, st.won, round(st.pnl::numeric, 2), round(st.base::numeric, 2))
        order by st.bar_time
      ) filter (where st.closed > 0),
      '[]'::jsonb
    ) as trades
  from steps st
  group by st.deployment_id
  order by st.deployment_id;
$$;
revoke all on function public.trading_trade_ledger(uuid) from public, anon;
grant execute on function public.trading_trade_ledger(uuid) to authenticated, service_role;

-- ── strategy_deployments ────────────────────────────────────────────────────
-- The table's own RLS was already per owner, but these two security-definer
-- readers returned every operator's deployments to anyone, signed in or not.
create or replace function public.strategy_deployment_configs()
returns table (
  id text, enabled boolean, enable_shorts boolean, starting_equity double precision,
  position_size_pct double precision, max_daily_loss_pct double precision,
  drawdown_limit_pct double precision, drawdown_pause_bars integer,
  teardown_requested_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.enabled, d.enable_shorts, d.starting_equity, d.position_size_pct,
         d.max_daily_loss_pct, d.drawdown_limit_pct, d.drawdown_pause_bars,
         d.teardown_requested_at
  from public.strategy_deployments d
  join public.trading_operators o on o.user_id = d.user_id
  where d.user_id = auth.uid();
$$;
revoke all on function public.strategy_deployment_configs() from public, anon;
grant execute on function public.strategy_deployment_configs() to authenticated;

create or replace function public.strategy_deployment_list()
returns table (
  id text, strategy_id text, symbol text, bar_interval text, params jsonb, enabled boolean,
  enable_shorts boolean, starting_equity double precision, position_size_pct double precision,
  max_daily_loss_pct double precision, drawdown_limit_pct double precision,
  drawdown_pause_bars integer, min_bars integer, history_days integer, backtest jsonb,
  created_at timestamptz, last_run_at timestamptz, last_action text
)
language sql
stable
security definer
set search_path = ''
as $$
  select d.id, d.strategy_id, d.symbol, d.bar_interval, d.params, d.enabled, d.enable_shorts,
         d.starting_equity, d.position_size_pct, d.max_daily_loss_pct, d.drawdown_limit_pct,
         d.drawdown_pause_bars, d.min_bars, d.history_days, d.backtest, d.created_at,
         d.last_run_at, d.last_action
  from public.strategy_deployments d
  join public.trading_operators o on o.user_id = d.user_id
  where d.user_id = auth.uid()
  order by d.created_at;
$$;
revoke all on function public.strategy_deployment_list() from public, anon;
grant execute on function public.strategy_deployment_list() to authenticated;
