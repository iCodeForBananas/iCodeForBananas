-- The dispatcher's per-deployment state (position, pending order, P&L
-- counters, the last bar it processed), moved here from the DynamoDB table
-- tradier-trading-app-state. One row per deployment id, the state as the
-- runtime's DeploymentState (trading/runtime/run.ts) in jsonb.
--
-- Only the dispatcher reads or writes it, as service_role through the two
-- functions below: RLS is on with no policies, and no other role has a grant.

create table public.trading_deployment_state (
  deployment_id           text primary key,
  state                   jsonb not null,
  -- Epoch ms of the bar the state was written for; a save never goes back.
  last_processed_bar_time bigint,
  updated_at              timestamptz not null default now()
);

alter table public.trading_deployment_state enable row level security;

grant select, insert, update on public.trading_deployment_state to service_role;

-- The deployment's state, or null before its first save.
create function public.load_trading_state(p_deployment_id text)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select state from public.trading_deployment_state where deployment_id = p_deployment_id;
$$;

-- Writes the state for bar p_bar_time, and raises if a state for that bar or
-- a later one is already there: two runs of one bar can't both trade on it.
create function public.save_trading_state(p_deployment_id text, p_state jsonb, p_bar_time bigint)
returns void
language plpgsql
set search_path = ''
as $$
begin
  insert into public.trading_deployment_state as s (deployment_id, state, last_processed_bar_time, updated_at)
  values (p_deployment_id, p_state, p_bar_time, now())
  on conflict (deployment_id) do update
    set state = excluded.state,
        last_processed_bar_time = excluded.last_processed_bar_time,
        updated_at = now()
    where s.last_processed_bar_time is null or s.last_processed_bar_time < excluded.last_processed_bar_time;
  if not found then
    raise exception 'state for % already written for bar % or later', p_deployment_id, p_bar_time;
  end if;
end;
$$;

revoke execute on function public.load_trading_state(text) from public;
revoke execute on function public.save_trading_state(text, jsonb, bigint) from public;
grant execute on function public.load_trading_state(text) to service_role;
grant execute on function public.save_trading_state(text, jsonb, bigint) to service_role;
