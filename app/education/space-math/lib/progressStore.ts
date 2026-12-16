// On-device progress history, kept in localStorage. Nothing is sent anywhere.
//
// Raw per-question rows would grow without bound, so history is kept in two
// layers:
//   - `skills`: lifetime totals per skill, updated on every answer
//   - `recent`: the raw rows from the last RECENT_DAYS, for the "this week" view
//
// Everything here except load/save is a pure function of its arguments.

import { SKILLS, SUBJECT_AREAS } from "./spaceMathSkills";

export const PROGRESS_KEY = "space-math-progress";

// What a game's progress is measured against: its skills, easiest first, and
// the groups the parent view sorts them into. Space Math's is the default.
export interface Catalog {
  skills: readonly { key: string; name: string; standard: string; subject: string }[];
  subjects: readonly { id: string; label: string; description: string }[];
}

export const MATH_CATALOG: Catalog = { skills: SKILLS, subjects: SUBJECT_AREAS };
const RECENT_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface SkillTotals {
  correct: number;
  total: number;
  sessions: number;
  lastSessionId: string | null;
  lastPlayed: string | null;
  firstMasteredAt: string | null;
  mastered: boolean; // right now; a skill can lose mastery after repeated misses
}

export interface RecentRow {
  skillId: string;
  sessionId: string;
  correct: boolean;
  at: string; // ISO timestamp
}

// One day's play, kept for good (a few dozen bytes a day) so growth can be
// charted over months, not only the RECENT_DAYS of raw rows.
export interface DayTotals {
  questions: number;
  correct: number;
}

export interface ProgressData {
  version: 1;
  skills: Record<string, SkillTotals>;
  recent: RecentRow[];
  days: Record<string, DayTotals>; // local "YYYY-MM-DD"
  totalSessions: number;
  totalQuestions: number;
  lastSessionId: string | null;
}

export function emptyProgress(): ProgressData {
  return { version: 1, skills: {}, recent: [], days: {}, totalSessions: 0, totalQuestions: 0, lastSessionId: null };
}

export function recordAnswer(
  data: ProgressData,
  answer: { skillId: string; sessionId: string; correct: boolean; mastered: boolean },
  now: Date = new Date(),
  catalog: Catalog = MATH_CATALOG,
): ProgressData {
  if (!catalog.skills.some((s) => s.key === answer.skillId)) return data;
  const at = now.toISOString();
  const prev: SkillTotals = data.skills[answer.skillId] ?? {
    correct: 0,
    total: 0,
    sessions: 0,
    lastSessionId: null,
    lastPlayed: null,
    firstMasteredAt: null,
    mastered: false,
  };
  const next: SkillTotals = {
    correct: prev.correct + (answer.correct ? 1 : 0),
    total: prev.total + 1,
    sessions: prev.sessions + (prev.lastSessionId === answer.sessionId ? 0 : 1),
    lastSessionId: answer.sessionId,
    lastPlayed: at,
    firstMasteredAt: prev.firstMasteredAt ?? (answer.mastered ? at : null),
    mastered: answer.mastered,
  };
  const cutoff = now.getTime() - RECENT_DAYS * DAY_MS;
  const recent = [
    ...data.recent.filter((r) => Date.parse(r.at) >= cutoff),
    { skillId: answer.skillId, sessionId: answer.sessionId, correct: answer.correct, at },
  ];
  const day = localDay(now);
  const prevDay = data.days[day] ?? { questions: 0, correct: 0 };
  return {
    ...data,
    skills: { ...data.skills, [answer.skillId]: next },
    recent,
    days: { ...data.days, [day]: { questions: prevDay.questions + 1, correct: prevDay.correct + (answer.correct ? 1 : 0) } },
    totalQuestions: data.totalQuestions + 1,
    totalSessions: data.totalSessions + (data.lastSessionId === answer.sessionId ? 0 : 1),
    lastSessionId: answer.sessionId,
  };
}

export function normalizeProgress(raw: unknown): ProgressData {
  if (!raw || typeof raw !== "object" || (raw as ProgressData).version !== 1) return emptyProgress();
  const r = raw as ProgressData;
  const skills: Record<string, SkillTotals> = {};
  if (r.skills && typeof r.skills === "object") {
    for (const [k, v] of Object.entries(r.skills)) {
      // Saves from before mastery could be lost: mastered once meant mastered.
      skills[k] = { ...v, mastered: v.mastered ?? v.firstMasteredAt !== null };
    }
  }
  return {
    version: 1,
    skills,
    recent: Array.isArray(r.recent) ? r.recent : [],
    days: r.days && typeof r.days === "object" ? r.days : daysFromRecent(Array.isArray(r.recent) ? r.recent : []),
    totalSessions: r.totalSessions ?? 0,
    totalQuestions: r.totalQuestions ?? 0,
    lastSessionId: r.lastSessionId ?? null,
  };
}

export function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Saves from before daily totals: rebuild what the raw rows still cover.
function daysFromRecent(recent: RecentRow[]): Record<string, DayTotals> {
  const days: Record<string, DayTotals> = {};
  for (const row of recent) {
    const day = localDay(new Date(row.at));
    const d = (days[day] ??= { questions: 0, correct: 0 });
    d.questions++;
    if (row.correct) d.correct++;
  }
  return days;
}

export function loadProgress(key: string = PROGRESS_KEY): ProgressData {
  try {
    return normalizeProgress(JSON.parse(localStorage.getItem(key) ?? "null"));
  } catch {
    return emptyProgress();
  }
}

export function saveProgress(data: ProgressData, key: string = PROGRESS_KEY) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.error("Failed to save progress", e);
  }
}

// ── Parent view summary ──────────────────────────────────────────────────────

export type SkillStatus = "mastered" | "practicing" | "not-started";

export interface SkillStat {
  key: string;
  name: string;
  standard: string;
  status: SkillStatus;
  correct: number;
  total: number;
  accuracy: number | null;
  sessionCount: number;
  lastPlayed: string | null;
}

export interface SubjectStat {
  id: string;
  label: string;
  description: string;
  masteredCount: number;
  practicingCount: number;
  totalCount: number;
  skills: SkillStat[];
}

export interface ProgressSummary {
  subjects: SubjectStat[];
  overallMasteredCount: number;
  overallTotalCount: number;
  totalSessions: number;
  totalQuestions: number;
  week: {
    newlyMastered: string[];
    practicingCount: number;
    reviewedCount: number;
    questions: number;
    accuracy: number | null;
  };
}

export function summarizeProgress(
  data: ProgressData,
  now: Date = new Date(),
  { skills: SKILLS, subjects: SUBJECT_AREAS }: Catalog = MATH_CATALOG,
): ProgressSummary {
  const weekAgo = now.getTime() - 7 * DAY_MS;
  const weekRows = data.recent.filter((r) => Date.parse(r.at) >= weekAgo);
  const weekSkills = new Set(weekRows.map((r) => r.skillId));

  const stats: Record<string, SkillStat> = {};
  for (const skill of SKILLS) {
    const t = data.skills[skill.key];
    const total = t?.total ?? 0;
    const correct = t?.correct ?? 0;
    stats[skill.key] = {
      key: skill.key,
      name: skill.name,
      standard: skill.standard,
      status: t?.mastered ? "mastered" : total > 0 ? "practicing" : "not-started",
      correct,
      total,
      accuracy: total > 0 ? correct / total : null,
      sessionCount: t?.sessions ?? 0,
      lastPlayed: t?.lastPlayed ?? null,
    };
  }

  const newlyMastered: string[] = [];
  let practicingCount = 0;
  let reviewedCount = 0;
  for (const skill of SKILLS) {
    if (!weekSkills.has(skill.key)) continue;
    const t = data.skills[skill.key];
    if (t?.mastered && t.firstMasteredAt && Date.parse(t.firstMasteredAt) >= weekAgo) newlyMastered.push(skill.name);
    else if (t?.mastered) reviewedCount++;
    else practicingCount++;
  }

  const weekCorrect = weekRows.filter((r) => r.correct).length;

  return {
    subjects: SUBJECT_AREAS.map((area) => {
      const skills = SKILLS.filter((s) => s.subject === area.id).map((s) => stats[s.key]);
      return {
        id: area.id,
        label: area.label,
        description: area.description,
        masteredCount: skills.filter((s) => s.status === "mastered").length,
        practicingCount: skills.filter((s) => s.status === "practicing").length,
        totalCount: skills.length,
        skills,
      };
    }),
    overallMasteredCount: SKILLS.filter((s) => stats[s.key].status === "mastered").length,
    overallTotalCount: SKILLS.length,
    totalSessions: data.totalSessions,
    totalQuestions: data.totalQuestions,
    week: {
      newlyMastered,
      practicingCount,
      reviewedCount,
      questions: weekRows.length,
      accuracy: weekRows.length > 0 ? weekCorrect / weekRows.length : null,
    },
  };
}

// ── Growth over time ─────────────────────────────────────────────────────────

export interface GrowthPoint {
  day: string; // local "YYYY-MM-DD"
  questions: number;
  accuracy: number | null;
  masteredToDate: number; // skills first mastered on or before this day
}

// One point per day played, oldest first. Mastery counts when a skill was
// first mastered, so a skill lost and re-earned later still counts once.
export function growthHistory(data: ProgressData): GrowthPoint[] {
  const masteredDays = Object.values(data.skills)
    .map((s) => (s.firstMasteredAt ? localDay(new Date(s.firstMasteredAt)) : null))
    .filter((d): d is string => d !== null)
    .sort();
  return Object.keys(data.days)
    .sort()
    .map((day) => {
      const t = data.days[day];
      return {
        day,
        questions: t.questions,
        accuracy: t.questions > 0 ? t.correct / t.questions : null,
        masteredToDate: masteredDays.filter((d) => d <= day).length,
      };
    });
}
