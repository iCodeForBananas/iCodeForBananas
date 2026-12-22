-- Every answer a signed-in player gives in Chord Practice, so the page can
-- show which chords they miss most and what they mistake each one for.
-- Signed-out play records nothing. Each player reads and adds only their own.

create table public.chord_practice_answers (
  id          bigint generated always as identity primary key,
  -- The chord asked about: name and grip together (PracticeChord.id), and its name.
  chord_id    text not null check (length(chord_id) <= 100),
  chord_name  text not null check (length(chord_name) <= 40),
  kind        text not null check (kind in ('name-it', 'find-it')),
  correct     boolean not null,
  -- The chord the player chose (the same as chord_name when right).
  picked_name text not null check (length(picked_name) <= 40),
  answered_at timestamptz not null default now(),
  user_id     text not null default auth.uid() references auth."user"(id) on delete cascade
);

create index chord_practice_answers_user_idx on public.chord_practice_answers (user_id, answered_at desc);

alter table public.chord_practice_answers enable row level security;

create policy "chord_practice_answers_select_own" on public.chord_practice_answers for select
  to authenticated using ((select auth.uid()) = user_id);
create policy "chord_practice_answers_insert_own" on public.chord_practice_answers for insert
  to authenticated with check ((select auth.uid()) = user_id);
create policy "chord_practice_answers_delete_own" on public.chord_practice_answers for delete
  to authenticated using ((select auth.uid()) = user_id);

grant select, insert, delete on public.chord_practice_answers to authenticated;
