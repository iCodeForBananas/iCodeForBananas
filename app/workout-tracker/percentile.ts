/**
 * Where a lift sits against the general adult male population.
 *
 * The table below is a banded strength-standards table supplied directly by
 * the user, not a cited or peer-reviewed dataset — and male-only, since
 * that's all it covers. Both of those need to stay visible wherever this is
 * shown, not just live here as a comment (see the caveat text in
 * WorkoutTrackerContent.tsx). Each row gives the 5x5 working weight, in lbs,
 * at the boundary of a percentile band — nine bands (below 5th, 5th-10th,
 * ..., 95th-99th, 99th+), eight boundaries. populationPercentile()
 * interpolates within a band so a progress bar can fill smoothly;
 * percentileBand() reports the band itself, because the table only has
 * nine bands of resolution and a single invented ordinal ("82nd
 * percentile") would claim precision it doesn't have.
 */

/*
 * Supporting data (checked 2026-12). No study measures barbell strength
 * across the whole male population, so none of these is the source of the
 * table. They are the reference points it was sanity-checked against. Most
 * sample people who already train, so they sit above the general
 * population; the table should land below them, and it does. Rough 5x5 to
 * 1RM conversion used when comparing: 1RM ≈ 5x5 weight / 0.85.
 *
 * Who trains at all:
 * - CDC NHIS 2020: 35.2% of US men (44.5% aged 18-44) meet the
 *   muscle-strengthening guideline (2+ days/week, push-ups count). Most men
 *   don't train, so a year of steady barbell work clears most of them.
 *   https://www.cdc.gov/mmwr/volumes/71/wr/mm7118a6.htm
 *   https://www.cdc.gov/nchs/products/databriefs/db443.htm
 *
 * Untrained / average men (estimates, not measured samples):
 * - Average man benches 68-88% of bodyweight (~135-175 lb 1RM).
 *   https://melmagazine.com/en-us/story/how-much-can-the-average-man-bench-press
 * - Untrained man: overhead press ~85 lb 1RM (ExRx/Rippetoe); beginner
 *   deadlift 85-135 lb. Outlift survey of ~600 male newsletter readers: most
 *   took a year to bench 135; ~1 in 10 press 135 after a year.
 *   https://outlift.com/how-much-can-the-average-man-lift
 * - Share of men who bench 225: estimates from ~0.4% to ~7%, none measured.
 *   https://generationiron.com/how-many-people-can-bench-225/
 *   https://fitnessvolt.com/how-many-people-can-bench-225-pounds/
 *
 * Trained or self-selected samples (upper reference, not population):
 * - Cooper Institute norms, men 20-29, machine bench 1RM / bodyweight:
 *   5th 0.72, 25th 0.90, 50th 1.06, 75th 1.26, 95th 1.63. Clinic patients,
 *   fitter than average.
 *   https://fitnessnorms.pages.dev/strength/cooper-bench-press/male/age-20-29
 * - Barbell Medicine: after one year of training, bench 0.7-1.1x, squat
 *   1-1.5x, deadlift 1.25-1.75x bodyweight; general population sits "well
 *   below" the 50th percentile of competitive powerlifters.
 *   https://www.barbellmedicine.com/blog/strength-standards/
 * - van den Hoek et al. 2024 (J Sci Med Sport), 809,986 drug-tested
 *   powerlifting entries: 90th percentile men 18-35 squat 2.83x, bench
 *   1.95x, deadlift 3.25x bodyweight.
 *   https://pubmed.ncbi.nlm.nih.gov/39060209/
 * - Strength Level (users' logged lifts), 1RM at 180 lb bodyweight,
 *   5th/20th/50th/80th/95th of lifters: bench 127/169/220/277/339, squat
 *   169/228/298/377/462, deadlift 201/268/348/438/535, OHP
 *   104/140/181/226 (from 20th), row 108/149/198/255/315.
 *   https://strengthlevel.com/strength-standards/bench-press/lb
 * - StrengthLog app users, average 1RM: bench 220, squat 265, deadlift 331.
 *   https://www.strengthlog.com/strength-training-statistics
 * - Boostcamp app users: median men's bench 160 lb; bench/squat 0.80,
 *   bench/deadlift 0.67.
 *   https://www.boostcamp.app/state-of-lifting/gender
 *   https://www.boostcamp.app/state-of-lifting-2025
 * - US Army fitness test: 3-rep-max deadlift scored 140 lb (60 pts) to
 *   340 lb (100 pts); active-duty men average 86 pts.
 *   https://www.military.com/daily-news/how-do-you-measure-heres-how-soldiers-are-scoring-army-combat-fitness-test.html
 *
 * Gaps: NHANES measures only grip and knee strength, no barbell lifts. ExRx
 * standards were not retrievable. Barbell row has the least data of any lift:
 * no study gives untrained-male row 1RMs, so it is checked by ratio to bench
 * instead. Strength Level's row/bench is ~0.87-0.92 at every level; rules of
 * thumb run lower (Gravitus 0.6-0.7, FitnessVolt 0.7-0.8, though
 * FitnessVolt's own row standards are derived from deadlift, not row data).
 * This table's row/bench ratio is 0.86-0.92 in every band, so the row bands
 * are as good as the bench bands and no better.
 *   https://gravitus.com/strength-standards/barbell-row
 *   https://fitnessvolt.com/rpe-training/how-much-should-i-barbell-row/
 */

export type LiftGroup = "push" | "pull" | "legs";

/** [percentile, weightLbs] boundaries between one band and the next, ascending. */
type PercentileTable = [percentile: number, weightLbs: number][];

const MALE_5X5_PERCENTILES: Record<string, PercentileTable> = {
  "Bench Press": [
    [5, 65], [10, 80], [25, 105], [50, 125], [75, 155], [90, 190], [95, 210], [99, 245],
  ],
  "Overhead Press": [
    [5, 40], [10, 50], [25, 65], [50, 80], [75, 95], [90, 115], [95, 130], [99, 155],
  ],
  Squat: [
    [5, 60], [10, 80], [25, 115], [50, 145], [75, 190], [90, 230], [95, 265], [99, 325],
  ],
  Deadlift: [
    [5, 90], [10, 115], [25, 140], [50, 175], [75, 220], [90, 265], [95, 300], [99, 370],
  ],
  "Barbell Row": [
    [5, 60], [10, 70], [25, 90], [50, 110], [75, 135], [90, 165], [95, 185], [99, 215],
  ],
};

/** Deadlift is in both pull and legs: it's a pull off the floor that the legs drive. */
export const LIFT_GROUPS: { group: LiftGroup; title: string; lifts: string[] }[] = [
  {
    group: "push",
    title: "Push",
    lifts: ["Bench Press", "Overhead Press"],
  },
  {
    group: "pull",
    title: "Pull",
    lifts: ["Deadlift", "Barbell Row"],
  },
  {
    group: "legs",
    title: "Legs",
    lifts: ["Squat", "Deadlift"],
  },
];

/**
 * Every lift once, in group order. A lift that sits in more than one group
 * (Deadlift) is a single row wherever the groups are flattened, so callers
 * that list lifts should read this rather than flatMap LIFT_GROUPS.
 */
export const PERCENTILE_LIFTS: string[] = [...new Set(LIFT_GROUPS.flatMap((group) => group.lifts))];

type BandLookup =
  | { kind: "below"; pct: number; weight: number }
  | { kind: "above"; pct: number }
  | { kind: "between"; p0: number; w0: number; p1: number; w1: number };

/** Where `weightLbs` falls in `lift`'s table, or null if the lift isn't in it. */
function findBand(lift: string, weightLbs: number): BandLookup | null {
  const table = MALE_5X5_PERCENTILES[lift];
  if (!table || !(weightLbs > 0)) return null;
  const [firstPct, firstLbs] = table[0];
  if (weightLbs < firstLbs) return { kind: "below", pct: firstPct, weight: firstLbs };
  const [lastPct, lastLbs] = table[table.length - 1];
  if (weightLbs >= lastLbs) return { kind: "above", pct: lastPct };
  for (let i = 0; i < table.length - 1; i++) {
    const [p0, w0] = table[i];
    const [p1, w1] = table[i + 1];
    if (weightLbs >= w0 && weightLbs < w1) return { kind: "between", p0, w0, p1, w1 };
  }
  return null; // unreachable — the table is exhaustive between its first and last points
}

/**
 * A continuous 0-100 estimate for `weightLbs` on `lift`, linearly
 * interpolated within its band — this drives a progress bar's fill width,
 * not something to print as a precise ordinal (see percentileBand() for
 * what to show a person). Below the table's lowest band this scales down
 * to 0 at 0 lbs; at or above its highest band it holds at that band's own
 * floor rather than extrapolating past data the table doesn't have. Null
 * when the lift isn't in the table or nothing's logged.
 */
export function populationPercentile(lift: string, weightLbs: number): number | null {
  const band = findBand(lift, weightLbs);
  if (!band) return null;
  if (band.kind === "below") return (weightLbs / band.weight) * band.pct;
  if (band.kind === "above") return band.pct;
  return band.p0 + ((weightLbs - band.w0) / (band.w1 - band.w0)) * (band.p1 - band.p0);
}

const ordinal = (n: number): string => {
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
  return `${n}${({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th"}`;
};

/**
 * The table's own band for `weightLbs` on `lift` — "75th–90th", "Below
 * 5th", "99th+" — rather than a single invented ordinal. Null when the
 * lift isn't in the table or nothing's logged.
 */
export function percentileBand(lift: string, weightLbs: number): string | null {
  const band = findBand(lift, weightLbs);
  if (!band) return null;
  if (band.kind === "below") return `Below ${ordinal(band.pct)}`;
  if (band.kind === "above") return `${ordinal(band.pct)}+`;
  return `${ordinal(band.p0)}–${ordinal(band.p1)}`;
}

/** Most recent entry per exercise by date; ties go to the heavier entry. */
export function latestWeights(logs: { exercise: string; date: string; weight?: number | null }[]): Map<string, { weight: number; date: string }> {
  const map = new Map<string, { weight: number; date: string }>();
  for (const l of logs) {
    const w = l.weight ?? 0;
    const prev = map.get(l.exercise);
    if (!prev || l.date > prev.date || (l.date === prev.date && w > prev.weight)) {
      map.set(l.exercise, { weight: w, date: l.date });
    }
  }
  return map;
}
