"use client";

import { useMemo } from "react";
import Link from "next/link";
import { growthHistory, loadProgress, MATH_CATALOG, PROGRESS_KEY, summarizeProgress, type Catalog } from "@/app/education/space-math/lib/progressStore";
import { ProgressReport } from "@/app/education/space-math/ProgressScreen";
import { SPELLING_CATALOG, SPELLING_PROGRESS_KEY } from "@/app/education/letter-monster/lib/spellingProgress";
import GrowthCharts from "./GrowthCharts";

// Everything the Education games have recorded on this device, one section
// per game: growth over time, then where each skill stands. Read once on
// load; the games are on other pages, so nothing changes underneath it.

const GAMES: { title: string; href: string; storageKey: string; catalog: Catalog }[] = [
  { title: "Letter Monster", href: "/education/letter-monster", storageKey: SPELLING_PROGRESS_KEY, catalog: SPELLING_CATALOG },
  { title: "Space Math", href: "/education/space-math", storageKey: PROGRESS_KEY, catalog: MATH_CATALOG },
];

export default function LearningProgressContent() {
  const games = useMemo(
    () =>
      GAMES.map((g) => {
        const data = loadProgress(g.storageKey);
        return { ...g, summary: summarizeProgress(data, new Date(), g.catalog), growth: growthHistory(data) };
      }),
    [],
  );

  return (
    <div data-track-view='learning-progress.learning-progress' className='w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 text-ink-primary'>
      <h1 className='sr-only'>Learning Progress</h1>
      <p className='text-sm text-ink-muted mb-6'>Kept on this device only. Nothing is sent anywhere.</p>
      {games.map((g) => (
        <section data-track-view='learning-progress.section' key={g.title} className='mb-10' aria-labelledby={`${g.storageKey}-h`}>
          <div className='flex items-baseline justify-between gap-3 mb-3'>
            <h2 id={`${g.storageKey}-h`} className='text-xl font-black'>
              {g.title}
            </h2>
            <Link data-track='learning-progress.play' href={g.href} className='inline-flex items-center text-sm font-bold text-primary-text hover:underline [@media(pointer:coarse)]:min-h-10 [@media(pointer:coarse)]:-my-2.5 [@media(pointer:coarse)]:px-2 [@media(pointer:coarse)]:-mx-2'>
              Play {g.title} →
            </Link>
          </div>
          {g.summary.totalQuestions === 0 ? (
            <p className='rounded-lg border border-line-subtle bg-surface-raised p-4 text-ink-muted'>
              No questions answered yet. Growth shows here after the first round.
            </p>
          ) : (
            <>
              <GrowthCharts points={g.growth} />
              <ProgressReport summary={g.summary} />
            </>
          )}
        </section>
      ))}
    </div>
  );
}
