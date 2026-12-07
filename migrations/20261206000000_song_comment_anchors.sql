-- Comments on a line of a song, and comments that have been dealt with.
--
-- A comment can now point at one line of the song: the section it was in (by
-- id, and by position for when the id is gone), the line's position in that
-- section, the line's text as it read when the comment was written, and the
-- words the commenter selected. The text is what finds the line again after
-- the song is edited (app/songwriter/commentAnchors.ts); the positions are the
-- fallback. A comment with no line_index is about the song as a whole, which
-- is what every comment written before this migration is.
--
-- Resolving marks a comment as dealt with, without deleting it. The song's
-- owner and the comment's author may resolve or reopen it, and may change
-- nothing else about it: the update grant covers those two columns only.

alter table public.song_comments
  add column section_id    text,
  add column section_index integer check (section_index >= 0),
  add column line_index    integer check (line_index >= 0),
  add column line_text     text check (length(line_text) <= 2000),
  add column quote         text check (length(quote) <= 500),
  add column resolved_at   timestamptz,
  add column resolved_by   text references auth."user"(id) on delete set null;

create index song_comments_resolved_by_idx on public.song_comments (resolved_by);

create policy "song_comments_resolve_author_or_owner" on public.song_comments for update
  to authenticated
  using (
    user_id = (select auth.uid()) or exists (
      select 1 from public.lead_sheets s
      where s.id = lead_sheet_id and s.user_id = (select auth.uid())))
  with check (
    (resolved_at is null and resolved_by is null)
    or (resolved_at is not null and resolved_by = (select auth.uid())));

grant update (resolved_at, resolved_by) on public.song_comments to authenticated;
