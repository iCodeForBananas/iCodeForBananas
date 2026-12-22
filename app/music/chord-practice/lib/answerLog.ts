import { createClient } from "@/utils/backend/client";
import type { Question } from "./chordPractice";
import type { AnswerRow } from "./weakSpots";

/** The most recent answers weak spots are worked out from: old habits fade out. */
const RECENT = 1000;

/**
 * Saves one answer for the signed-in player. Best effort: a failed save
 * (offline, signed out since) costs one data point and nothing else.
 */
export function recordAnswer(question: Question, pick: number): void {
  const db = createClient();
  if (!db) return;
  const row: AnswerRow = {
    chord_id: question.chord.id,
    chord_name: question.chord.name,
    kind: question.kind,
    correct: pick === question.answer,
    picked_name: question.options[pick]?.name ?? "",
  };
  void Promise.resolve(db.from("chord_practice_answers").insert(row)).catch(() => {});
}

/** The player's recent answers, newest first; null when they can't be read. */
export async function loadAnswers(userId: string): Promise<AnswerRow[] | null> {
  const db = createClient();
  if (!db) return null;
  const { data, error } = await db
    .from("chord_practice_answers")
    .select("chord_id, chord_name, kind, correct, picked_name")
    .eq("user_id", userId)
    .order("answered_at", { ascending: false })
    .limit(RECENT);
  if (error || !data) return null;
  return data as AnswerRow[];
}
