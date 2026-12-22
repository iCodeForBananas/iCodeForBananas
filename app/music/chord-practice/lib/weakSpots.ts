import type { QuestionKind } from "./chordPractice";

/** One answer as stored in chord_practice_answers. */
export interface AnswerRow {
  chord_id: string;
  chord_name: string;
  kind: QuestionKind;
  correct: boolean;
  picked_name: string;
}

export interface WeakSpot {
  chordId: string;
  name: string;
  attempts: number;
  misses: number;
  /** Right answers out of attempts, 0 to 1. */
  accuracy: number;
  /** The chord most often picked instead, when there is one. */
  confusedWith: string | null;
  /** Which way round it's missed more: naming the grip, or finding the grip for the name. */
  weakerAt: QuestionKind | null;
}

/**
 * The chords a player misses most, worst first. A chord counts once it has
 * been missed at all; ranking uses the miss rate with three imagined hits
 * and one imagined miss added, so one miss in one try doesn't outrank three
 * in five.
 */
export function weakSpots(rows: readonly AnswerRow[], limit = 5): WeakSpot[] {
  const by = new Map<string, { name: string; attempts: number; misses: number; picks: Map<string, number>; missKind: Record<QuestionKind, number>; kind: Record<QuestionKind, number> }>();
  for (const r of rows) {
    let s = by.get(r.chord_id);
    if (!s) {
      s = { name: r.chord_name, attempts: 0, misses: 0, picks: new Map(), missKind: { "name-it": 0, "find-it": 0 }, kind: { "name-it": 0, "find-it": 0 } };
      by.set(r.chord_id, s);
    }
    s.attempts++;
    s.kind[r.kind]++;
    if (!r.correct) {
      s.misses++;
      s.missKind[r.kind]++;
      if (r.picked_name !== r.chord_name) s.picks.set(r.picked_name, (s.picks.get(r.picked_name) ?? 0) + 1);
    }
  }
  const score = (misses: number, attempts: number) => (misses + 1) / (attempts + 4);
  return [...by.entries()]
    .filter(([, s]) => s.misses > 0)
    .sort(([, a], [, b]) => score(b.misses, b.attempts) - score(a.misses, a.attempts) || b.misses - a.misses)
    .slice(0, limit)
    .map(([chordId, s]) => {
      const top = [...s.picks.entries()].sort((a, b) => b[1] - a[1])[0];
      const rate = (k: QuestionKind) => (s.kind[k] ? s.missKind[k] / s.kind[k] : 0);
      const weakerAt = rate("name-it") === rate("find-it") ? null : rate("name-it") > rate("find-it") ? "name-it" : "find-it";
      return { chordId, name: s.name, attempts: s.attempts, misses: s.misses, accuracy: (s.attempts - s.misses) / s.attempts, confusedWith: top?.[0] ?? null, weakerAt };
    });
}
