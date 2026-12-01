-- Run in the Supabase SQL editor (project ifoqswaefljxbqeothmi), then
-- download the result as CSV. Each row's `stmt` is one statement for the
-- Amplify database (migrations/20261201000000_initial_schema.sql); run them in
-- `ord` order, in one transaction: scripts/migrate-from-supabase/import.mjs
-- does that.
--
-- Supabase user ids don't exist in Amplify, so every row carries its owner's
-- email and the import looks the owner up in auth."user" by it. A row whose
-- owner has no Amplify account yet is skipped (owner-only tables) or kept
-- without an owner (trading snapshots and fills, which allow that). Rows
-- already there are left alone, so running it twice is safe.
--
-- Only the live tables are exported; the tables of removed features are not.

with owners as (
  select id, lower(email) as email from auth.users
),
src as (
  select 1 as step, 'lead_sheets' as tbl, 'owner' as kind,
         to_jsonb(t) || jsonb_build_object('owner_email', o.email) as r
  from public.lead_sheets t left join owners o on o.id = t.user_id
  union all
  select 2, 'lead_sheet_revisions', 'sheet_child', to_jsonb(t)
  from public.lead_sheet_revisions t
  union all
  select 3, 'song_comments', 'owner_sheet_child', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.song_comments t left join owners o on o.id = t.user_id
  union all
  select 4, 'arrangement_tracks', 'owner_sheet_child', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.arrangement_tracks t left join owners o on o.id = t.user_id
  union all
  select 5, 'workout_logs', 'owner', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.workout_logs t left join owners o on o.id = t.user_id
  union all
  select 6, 'trading_operators', 'owner', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.trading_operators t left join owners o on o.id = t.user_id
  union all
  select 7, 'strategy_deployments', 'owner', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.strategy_deployments t left join owners o on o.id = t.user_id
  union all
  select 8, 'trading_equity_snapshots', 'owner_optional', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.trading_equity_snapshots t left join owners o on o.id = t.user_id
  union all
  select 9, 'trading_fills', 'owner_optional', to_jsonb(t) || jsonb_build_object('owner_email', o.email)
  from public.trading_fills t left join owners o on o.id = t.user_id
),
numbered as (
  -- lead_sheets stays in one chunk so a fork and its source land together.
  select *, case when tbl = 'lead_sheets' then 0
                 else (row_number() over (partition by tbl order by r->>'id', r->>'bar_time', r->>'order_id') - 1) / 200
            end as chunk
  from src
),
chunks as (
  select step, tbl, kind, chunk, jsonb_agg(r) as rows from numbered group by step, tbl, kind, chunk
),
stmts as (
  select step, chunk,
    format(
      'insert into public.%1$s select (jsonb_populate_record(null::public.%1$s, (r - ''owner_email'')%2$s)).* '
      'from jsonb_array_elements($icfb$%3$s$icfb$::jsonb) r %4$s %5$s on conflict do nothing;',
      tbl,
      case kind
        when 'sheet_child' then ''
        when 'owner_optional' then ' || jsonb_build_object(''user_id'', u.id)'
        else ' || jsonb_build_object(''user_id'', u.id)'
             || case when tbl = 'lead_sheets' then ' || jsonb_build_object(''forked_from_id'', null)' else '' end
      end,
      rows::text,
      case kind
        when 'sheet_child' then ''
        when 'owner_optional' then 'left join auth."user" u on lower(u.email) = r->>''owner_email'''
        else 'join auth."user" u on lower(u.email) = r->>''owner_email'''
      end,
      case kind
        when 'sheet_child' then 'where exists (select 1 from public.lead_sheets s where s.id = (r->>''lead_sheet_id'')::uuid)'
        when 'owner_sheet_child' then 'where exists (select 1 from public.lead_sheets s where s.id = (r->>' ||
             case when tbl = 'arrangement_tracks' then '''sheet_id''' else '''lead_sheet_id''' end || ')::uuid)'
        else ''
      end
    ) as stmt
  from chunks
  union all
  -- Forks point at their source once every song is in.
  select 1, 1,
    format(
      'update public.lead_sheets s set forked_from_id = (r->>''forked_from_id'')::uuid '
      'from jsonb_array_elements($icfb$%s$icfb$::jsonb) r '
      'where s.id = (r->>''id'')::uuid and r->>''forked_from_id'' is not null '
      'and exists (select 1 from public.lead_sheets f where f.id = (r->>''forked_from_id'')::uuid);',
      (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'forked_from_id', forked_from_id)), '[]'::jsonb)
       from public.lead_sheets where forked_from_id is not null)::text
    )
)
select row_number() over (order by step, chunk) as ord, stmt
from stmts
order by ord;
