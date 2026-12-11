-- Clicks and page views from every visitor, for the Analytics workspace
-- (app/analytics). The browser still keeps its own copy in localStorage; it
-- also sends each event here in batches (app/analytics/_lib/remote.ts) so the
-- User Journeys view can show everyone's journeys, not one device's.
--
-- Anyone may add events, signed in or not: the sign-in flow is one of the
-- journeys worth timing. A signed-out visitor's rows have no user_id; a
-- signed-in visitor's carry theirs, and can't claim anyone else's.
--
-- Nobody but an analytics viewer may read them. Viewers are listed in
-- analytics_viewers, which, like trading_operators, has no policies or grants:
-- add or remove someone as service_role. It starts with the trading operators.

create table public.ui_events (
  id         bigint generated always as identity primary key,
  -- When it happened in the browser, epoch ms (the view's clock), and when it arrived.
  t          bigint not null,
  received_at timestamptz not null default now(),
  session    text not null check (length(session) <= 100),
  kind       text not null check (kind in ('click', 'view')),
  action     text not null check (length(action) <= 200),
  label      text not null default '' check (length(label) <= 200),
  path       text not null check (length(path) <= 500),
  workspace  text not null check (length(workspace) <= 40),
  user_id    text default auth.uid() references auth."user"(id) on delete set null
);

create index ui_events_t_idx on public.ui_events (t);
create index ui_events_user_idx on public.ui_events (user_id);

alter table public.ui_events enable row level security;

create table public.analytics_viewers (
  user_id    text primary key references auth."user"(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.analytics_viewers enable row level security;
-- No policies and no grants: only service_role and the definer below read it.

insert into public.analytics_viewers (user_id)
  select user_id from public.trading_operators
  on conflict do nothing;

create function private.is_analytics_viewer()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.analytics_viewers where user_id = (select auth.uid()));
$$;

revoke execute on function private.is_analytics_viewer() from public;
grant execute on function private.is_analytics_viewer() to authenticated;

-- So the view can tell "no events yet" from "not allowed to see them".
create function public.is_analytics_viewer()
returns boolean
language sql
stable
set search_path = ''
as $$
  select private.is_analytics_viewer();
$$;

revoke execute on function public.is_analytics_viewer() from public;
grant execute on function public.is_analytics_viewer() to authenticated;

create policy "ui_events_insert_anon" on public.ui_events for insert
  to anon with check (user_id is null);
create policy "ui_events_insert_own" on public.ui_events for insert
  to authenticated with check (user_id = (select auth.uid()));
create policy "ui_events_select_viewer" on public.ui_events for select
  to authenticated using ((select private.is_analytics_viewer()));

-- Insert only the recorded columns: id, received_at and user_id are the server's.
grant insert (t, session, kind, action, label, path, workspace) on public.ui_events to anon, authenticated;
grant select on public.ui_events to authenticated;
