-- Chord Practice gains a third kind of question: pick the notes a chord is
-- made of. Its answers are kept like the other two.

alter table public.chord_practice_answers drop constraint if exists chord_practice_answers_kind_check;
alter table public.chord_practice_answers add constraint chord_practice_answers_kind_check
  check (kind in ('name-it', 'find-it', 'notes-it'));
