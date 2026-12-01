-- The live Supabase schema (project ifoqswaefljxbqeothmi, read 2026-11-30),
-- ported to the Amplify Gen 3 backend in one file.
--
-- What changed on the way:
--   - Owner columns are text (Amplify user ids) referencing auth."user"(id);
--     Supabase's were uuid referencing auth.users(id).
--   - Policies are TO authenticated (or anon where a song is shared) and use
--     (select auth.uid()). Grants are only what each role uses: Supabase had
--     granted anon every privilege on most tables and leaned on RLS alone.
--   - is_trading_operator() is SECURITY DEFINER, so it lives in `private`,
--     which the Data API doesn't serve.
--   - The trading Lambdas run in this AWS account and call the Data API as
--     service_role (SigV4). Their functions take no reporter token and only
--     service_role may execute them; trading_equity_reporters is gone.
--   - Tables from removed features (games, polls, setlists, space math, word
--     climb, notes) are not carried over; their rows are in the archive.

create schema if not exists private;

-- ─── Songs ───────────────────────────────────────────────────────────────────

create table public.lead_sheets (
  id                 uuid primary key default gen_random_uuid(),
  user_id            text not null default auth.uid() references auth."user"(id) on delete cascade,
  title              text not null default 'Untitled',
  key                text default '',
  tempo              integer,
  general_notes      text default '',
  sections           jsonb default '[]'::jsonb,
  created_at         timestamptz default now(),
  updated_at         timestamptz default now(),
  metadata           jsonb not null default '{}'::jsonb,
  visibility         text not null default 'private'
                     check (visibility in ('private', 'unlisted', 'public')),
  forked_from_id     uuid references public.lead_sheets(id) on delete set null,
  forked_from_title  text,
  forked_from_author text,
  chordpro           text,
  artist             text,
  capo               integer,
  time_signature     text
);

create index lead_sheets_user_idx on public.lead_sheets (user_id);
create index lead_sheets_title_idx on public.lead_sheets (user_id, lower(title));
create index lead_sheets_artist_idx on public.lead_sheets (user_id, lower(artist));
create index lead_sheets_public_idx on public.lead_sheets (visibility, updated_at desc)
  where visibility = 'public';

alter table public.lead_sheets enable row level security;

create policy "lead_sheets_select_shared" on public.lead_sheets for select
  to anon, authenticated using (visibility in ('unlisted', 'public'));
create policy "lead_sheets_select_own" on public.lead_sheets for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "lead_sheets_insert_own" on public.lead_sheets for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "lead_sheets_update_own" on public.lead_sheets for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "lead_sheets_delete_own" on public.lead_sheets for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select on public.lead_sheets to anon;
grant select, insert, update, delete on public.lead_sheets to authenticated;


create table public.lead_sheet_revisions (
  id            uuid primary key default gen_random_uuid(),
  lead_sheet_id uuid not null references public.lead_sheets(id) on delete cascade,
  raw_text      text not null,
  created_at    timestamptz default now()
);

create index lead_sheet_revisions_lead_sheet_id_created_at_idx
  on public.lead_sheet_revisions (lead_sheet_id, created_at desc);

alter table public.lead_sheet_revisions enable row level security;

-- A revision belongs to whoever owns its song.
create policy "lead_sheet_revisions_select_own" on public.lead_sheet_revisions for select
  to authenticated using (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id and s.user_id = (select auth.uid())));
create policy "lead_sheet_revisions_insert_own" on public.lead_sheet_revisions for insert
  to authenticated with check (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id and s.user_id = (select auth.uid())));
create policy "lead_sheet_revisions_update_own" on public.lead_sheet_revisions for update
  to authenticated using (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id and s.user_id = (select auth.uid())))
  with check (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id and s.user_id = (select auth.uid())));
create policy "lead_sheet_revisions_delete_own" on public.lead_sheet_revisions for delete
  to authenticated using (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id and s.user_id = (select auth.uid())));

grant select, insert, update, delete on public.lead_sheet_revisions to authenticated;


create table public.arrangement_tracks (
  id           uuid primary key default gen_random_uuid(),
  sheet_id     uuid not null references public.lead_sheets(id) on delete cascade,
  user_id      text not null default auth.uid() references auth."user"(id) on delete cascade,
  name         text not null,
  type         text not null default 'other',
  mime_type    text not null default 'audio/webm',
  storage_path text not null,
  duration_sec double precision not null default 0,
  volume       double precision not null default 0.8,
  muted        boolean not null default false,
  offset_ms    integer not null default 0,
  created_at   timestamptz not null default now()
);

create index arrangement_tracks_user_idx on public.arrangement_tracks (user_id);
create index arrangement_tracks_sheet_idx on public.arrangement_tracks (sheet_id);

alter table public.arrangement_tracks enable row level security;

create policy "arrangement_tracks_select_own" on public.arrangement_tracks for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "arrangement_tracks_insert_own" on public.arrangement_tracks for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "arrangement_tracks_update_own" on public.arrangement_tracks for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "arrangement_tracks_delete_own" on public.arrangement_tracks for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.arrangement_tracks to authenticated;


create table public.song_comments (
  id            uuid primary key default gen_random_uuid(),
  lead_sheet_id uuid not null references public.lead_sheets(id) on delete cascade,
  user_id       text not null default auth.uid() references auth."user"(id) on delete cascade,
  author_name   text,
  body          text not null check (length(body) between 1 and 4000),
  created_at    timestamptz not null default now()
);

create index song_comments_sheet_idx on public.song_comments (lead_sheet_id, created_at);
create index song_comments_user_idx on public.song_comments (user_id);

alter table public.song_comments enable row level security;

-- Comments are as visible as their song; anyone who can see it may comment.
create policy "song_comments_select_visible" on public.song_comments for select
  to anon, authenticated using (exists (
    select 1 from public.lead_sheets s
    where s.id = lead_sheet_id
      and (s.user_id = (select auth.uid()) or s.visibility in ('unlisted', 'public'))));
create policy "song_comments_insert_visible" on public.song_comments for insert
  to authenticated with check (
    user_id = (select auth.uid()) and exists (
      select 1 from public.lead_sheets s
      where s.id = lead_sheet_id
        and (s.user_id = (select auth.uid()) or s.visibility in ('unlisted', 'public'))));
-- The author, or the song's owner, may remove a comment.
create policy "song_comments_delete_author_or_owner" on public.song_comments for delete
  to authenticated using (
    user_id = (select auth.uid()) or exists (
      select 1 from public.lead_sheets s
      where s.id = lead_sheet_id and s.user_id = (select auth.uid())));

grant select on public.song_comments to anon;
grant select, insert, delete on public.song_comments to authenticated;

-- ─── Workouts ────────────────────────────────────────────────────────────────

create table public.workout_logs (
  id         uuid primary key default gen_random_uuid(),
  exercise   text not null,
  date       date not null,
  weight     numeric,
  created_at timestamptz default now(),
  user_id    text not null default auth.uid() references auth."user"(id) on delete cascade
);

create index workout_logs_user_idx on public.workout_logs (user_id);

alter table public.workout_logs enable row level security;

create policy "workout_logs_select_own" on public.workout_logs for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "workout_logs_insert_own" on public.workout_logs for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "workout_logs_update_own" on public.workout_logs for update
  to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
create policy "workout_logs_delete_own" on public.workout_logs for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.workout_logs to authenticated;

-- ─── Trading ─────────────────────────────────────────────────────────────────

create table public.trading_operators (
  user_id    text primary key references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.trading_operators enable row level security;
-- No policies and no grants: only service_role and the definer below read it.

create function private.is_trading_operator()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.trading_operators where user_id = (select auth.uid()));
$$;

revoke execute on function private.is_trading_operator() from public;
grant usage on schema private to authenticated;
grant execute on function private.is_trading_operator() to authenticated;


create table public.strategy_deployments (
  id                    text primary key
                        check (id ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(id) <= 200),
  user_id               text not null default auth.uid() references auth."user"(id) on delete cascade,
  strategy_id           text not null,
  symbol                text not null check (symbol ~ '^[A-Z][A-Z0-9.]{0,9}$'),
  bar_interval          text not null check (bar_interval in ('5min', '15min', '30min', '1h', '1d')),
  params                jsonb not null default '{}'::jsonb,
  enable_shorts         boolean not null,
  starting_equity       double precision not null check (starting_equity > 0),
  position_size_pct     double precision not null check (position_size_pct > 0 and position_size_pct <= 100),
  max_daily_loss_pct    double precision not null check (max_daily_loss_pct > 0 and max_daily_loss_pct <= 100),
  drawdown_limit_pct    double precision not null check (drawdown_limit_pct > 0 and drawdown_limit_pct <= 100),
  drawdown_pause_bars   integer not null check (drawdown_pause_bars >= 0),
  min_bars              integer not null check (min_bars >= 1),
  history_days          integer not null check (history_days between 1 and 3650),
  enabled               boolean not null default true,
  backtest              jsonb,
  last_run_at           timestamptz,
  last_action           text,
  last_reason           text,
  last_error            text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  teardown_requested_at timestamptz,
  constraint strategy_deployments_teardown_not_enabled
    check (teardown_requested_at is null or not enabled)
);

create index strategy_deployments_user_idx on public.strategy_deployments (user_id);
create unique index strategy_deployments_one_enabled_per_symbol
  on public.strategy_deployments (symbol) where enabled;

create function public.strategy_deployments_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger strategy_deployments_touch before update on public.strategy_deployments
  for each row execute function public.strategy_deployments_touch();

alter table public.strategy_deployments enable row level security;

create policy "strategy_deployments_select_operator" on public.strategy_deployments for select
  to authenticated using (user_id = (select auth.uid()) and (select private.is_trading_operator()));
create policy "strategy_deployments_insert_operator" on public.strategy_deployments for insert
  to authenticated with check (user_id = (select auth.uid()) and (select private.is_trading_operator()));
create policy "strategy_deployments_update_operator" on public.strategy_deployments for update
  to authenticated using (user_id = (select auth.uid()) and (select private.is_trading_operator()))
  with check (user_id = (select auth.uid()) and (select private.is_trading_operator()));
create policy "strategy_deployments_delete_operator" on public.strategy_deployments for delete
  to authenticated using (user_id = (select auth.uid()) and (select private.is_trading_operator()));

grant select, insert, update, delete on public.strategy_deployments to authenticated;


create table public.trading_equity_snapshots (
  deployment_id   text not null,
  bar_time        timestamptz not null,
  strategy_id     text not null,
  symbol          text not null,
  bar_interval    text not null,
  equity          double precision not null check (equity > 0),
  realized_pnl    double precision not null,
  unrealized_pnl  double precision not null,
  position_shares double precision not null,
  trades_closed   integer not null,
  winning_trades  integer not null,
  reported_at     timestamptz not null default now(),
  user_id         text references auth."user"(id) on delete cascade,
  primary key (deployment_id, bar_time)
);

create index trading_equity_snapshots_user_id on public.trading_equity_snapshots (user_id);

alter table public.trading_equity_snapshots enable row level security;

create policy "trading_equity_snapshots_select_own" on public.trading_equity_snapshots for select
  to authenticated using (user_id = (select auth.uid()));

grant select on public.trading_equity_snapshots to authenticated;


create table public.trading_fills (
  deployment_id         text not null,
  order_id              text not null,
  strategy_id           text not null,
  symbol                text not null,
  bar_interval          text not null,
  action                text not null check (action in ('open', 'close')),
  position_side         text not null check (position_side in ('long', 'short')),
  order_side            text not null check (order_side in ('buy', 'sell', 'sell_short', 'buy_to_cover')),
  shares                integer not null check (shares > 0),
  fill_price            double precision not null check (fill_price > 0),
  fill_time             timestamptz not null,
  placed_at             timestamptz,
  reason                text,
  entry_price           double precision,
  realized_pnl          double precision,
  trade_pnl             double precision,
  position_shares_after integer not null,
  realized_pnl_total    double precision not null,
  equity_after          double precision not null check (equity_after > 0),
  trades_closed         integer not null,
  winning_trades        integer not null,
  pnl_scale             double precision not null default 1 check (pnl_scale > 0),
  source                text not null check (source in ('live', 'backfill')),
  recorded_at           timestamptz not null default now(),
  user_id               text references auth."user"(id) on delete cascade,
  primary key (deployment_id, order_id)
);

create index trading_fills_fill_time on public.trading_fills (deployment_id, fill_time);
create index trading_fills_user_id on public.trading_fills (user_id);

alter table public.trading_fills enable row level security;

create policy "trading_fills_select_own" on public.trading_fills for select
  to authenticated using (user_id = (select auth.uid()));

grant select on public.trading_fills to authenticated;

-- A fill is history: nothing rewrites or removes one.
create function public.trading_fills_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'trading_fills is append-only: % refused', tg_op using errcode = '42501';
end;
$$;

create trigger trading_fills_append_only before update or delete on public.trading_fills
  for each row execute function public.trading_fills_append_only();

-- A report names its deployment, not its owner: stamp the owner from the
-- deployment, or from the deployment's earlier snapshots once it is gone.
create function public.trading_stamp_owner()
returns trigger
language plpgsql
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

create trigger trading_equity_snapshots_owner before insert on public.trading_equity_snapshots
  for each row execute function public.trading_stamp_owner();
create trigger trading_fills_owner before insert on public.trading_fills
  for each row execute function public.trading_stamp_owner();

-- ─── Trading: reads for the signed-in operator ───────────────────────────────
-- Invoker functions: strategy_deployments' policies already limit them to the
-- caller's rows, and only while the caller is a trading operator.

create function public.strategy_deployment_configs()
returns table (
  id text, enabled boolean, enable_shorts boolean, starting_equity double precision,
  position_size_pct double precision, max_daily_loss_pct double precision,
  drawdown_limit_pct double precision, drawdown_pause_bars integer,
  teardown_requested_at timestamptz
)
language sql
stable
set search_path = ''
as $$
  select d.id, d.enabled, d.enable_shorts, d.starting_equity, d.position_size_pct,
         d.max_daily_loss_pct, d.drawdown_limit_pct, d.drawdown_pause_bars,
         d.teardown_requested_at
  from public.strategy_deployments d
  where d.user_id = (select auth.uid());
$$;

create function public.strategy_deployment_list()
returns table (
  id text, strategy_id text, symbol text, bar_interval text, params jsonb, enabled boolean,
  enable_shorts boolean, starting_equity double precision, position_size_pct double precision,
  max_daily_loss_pct double precision, drawdown_limit_pct double precision,
  drawdown_pause_bars integer, min_bars integer, history_days integer, backtest jsonb,
  created_at timestamptz, last_run_at timestamptz, last_action text
)
language sql
stable
set search_path = ''
as $$
  select d.id, d.strategy_id, d.symbol, d.bar_interval, d.params, d.enabled, d.enable_shorts,
         d.starting_equity, d.position_size_pct, d.max_daily_loss_pct, d.drawdown_limit_pct,
         d.drawdown_pause_bars, d.min_bars, d.history_days, d.backtest, d.created_at,
         d.last_run_at, d.last_action
  from public.strategy_deployments d
  where d.user_id = (select auth.uid())
  order by d.created_at;
$$;

-- The leaderboard's curves and trade ledger. p_user_id is for server code
-- calling as service_role; a signed-in caller gets only their own rows anyway,
-- through trading_equity_snapshots' policy.
create function public.trading_equity_curves(p_user_id text default null)
returns table (
  deployment_id text, strategy_id text, symbol text, bar_interval text,
  starting_at timestamptz, starting_equity double precision, starting_trades_closed integer,
  starting_winning_trades integer, latest_at timestamptz, position_shares double precision,
  trades_closed integer, winning_trades integer, points jsonb
)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select s.* from public.trading_equity_snapshots s
    where s.user_id = coalesce(p_user_id, (select auth.uid()))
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

create function public.trading_trade_ledger(p_user_id text default null)
returns table (deployment_id text, bars integer, bars_in_position integer, trades jsonb)
language sql
stable
set search_path = ''
as $$
  with mine as (
    select s.* from public.trading_equity_snapshots s
    where s.user_id = coalesce(p_user_id, (select auth.uid()))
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

-- ─── Trading: calls from the Lambdas (service_role only) ─────────────────────

create function public.strategy_deployments_to_run()
returns setof public.strategy_deployments
language sql
stable
set search_path = ''
as $$
  select d.* from public.strategy_deployments d
  join public.trading_operators o on o.user_id = d.user_id
  where d.enabled or d.teardown_requested_at is not null
  order by d.created_at;
$$;

create function public.report_strategy_deployment_run(
  p_id text, p_at timestamptz, p_action text, p_reason text, p_error text
)
returns void
language sql
set search_path = ''
as $$
  update public.strategy_deployments
  set last_run_at = p_at,
      last_action = left(p_action, 100),
      last_reason = left(p_reason, 1000),
      last_error = left(p_error, 1000)
  where id = p_id and (last_run_at is null or last_run_at <= p_at);
$$;

create function public.finish_strategy_deployment_teardown(p_id text)
returns void
language sql
set search_path = ''
as $$
  delete from public.strategy_deployments
  where id = p_id and teardown_requested_at is not null and not enabled;
$$;

create function public.report_trading_equity(
  p_deployment_id text, p_bar_time timestamptz, p_strategy_id text, p_symbol text,
  p_bar_interval text, p_equity double precision, p_realized_pnl double precision,
  p_unrealized_pnl double precision, p_position_shares double precision,
  p_trades_closed integer, p_winning_trades integer
)
returns void
language sql
set search_path = ''
as $$
  insert into public.trading_equity_snapshots (
    deployment_id, bar_time, strategy_id, symbol, bar_interval, equity,
    realized_pnl, unrealized_pnl, position_shares, trades_closed, winning_trades
  ) values (
    p_deployment_id, p_bar_time, p_strategy_id, p_symbol, p_bar_interval, p_equity,
    p_realized_pnl, p_unrealized_pnl, p_position_shares, p_trades_closed, p_winning_trades
  )
  on conflict (deployment_id, bar_time) do update set
    equity = excluded.equity,
    realized_pnl = excluded.realized_pnl,
    unrealized_pnl = excluded.unrealized_pnl,
    position_shares = excluded.position_shares,
    trades_closed = excluded.trades_closed,
    winning_trades = excluded.winning_trades,
    reported_at = now();
$$;

create function public.report_trading_fill(
  p_deployment_id text, p_order_id text, p_strategy_id text, p_symbol text,
  p_bar_interval text, p_action text, p_position_side text, p_order_side text,
  p_shares integer, p_fill_price double precision, p_fill_time timestamptz,
  p_placed_at timestamptz, p_reason text, p_entry_price double precision,
  p_realized_pnl double precision, p_trade_pnl double precision,
  p_position_shares_after integer, p_realized_pnl_total double precision,
  p_equity_after double precision, p_trades_closed integer, p_winning_trades integer,
  p_pnl_scale double precision, p_source text
)
returns void
language sql
set search_path = ''
as $$
  insert into public.trading_fills (
    deployment_id, order_id, strategy_id, symbol, bar_interval, action,
    position_side, order_side, shares, fill_price, fill_time, placed_at, reason,
    entry_price, realized_pnl, trade_pnl, position_shares_after,
    realized_pnl_total, equity_after, trades_closed, winning_trades, pnl_scale, source
  ) values (
    p_deployment_id, p_order_id, p_strategy_id, p_symbol, p_bar_interval, p_action,
    p_position_side, p_order_side, p_shares, p_fill_price, p_fill_time, p_placed_at, p_reason,
    p_entry_price, p_realized_pnl, p_trade_pnl, p_position_shares_after,
    p_realized_pnl_total, p_equity_after, p_trades_closed, p_winning_trades,
    coalesce(p_pnl_scale, 1), p_source
  )
  on conflict (deployment_id, order_id) do nothing;
$$;

-- ─── Function access ─────────────────────────────────────────────────────────
-- Postgres grants EXECUTE to PUBLIC on every new function; take it back, then
-- give each function only to the roles that call it.

revoke execute on all functions in schema public from public;

grant execute on function public.strategy_deployment_configs() to authenticated;
grant execute on function public.strategy_deployment_list() to authenticated;
grant execute on function public.trading_equity_curves(text) to authenticated, service_role;
grant execute on function public.trading_trade_ledger(text) to authenticated, service_role;

grant execute on function public.strategy_deployments_to_run() to service_role;
grant execute on function public.report_strategy_deployment_run(text, timestamptz, text, text, text) to service_role;
grant execute on function public.finish_strategy_deployment_teardown(text) to service_role;
grant execute on function public.report_trading_equity(text, timestamptz, text, text, text, double precision, double precision, double precision, double precision, integer, integer) to service_role;
grant execute on function public.report_trading_fill(text, text, text, text, text, text, text, text, integer, double precision, timestamptz, timestamptz, text, double precision, double precision, double precision, integer, double precision, double precision, integer, integer, double precision, text) to service_role;
