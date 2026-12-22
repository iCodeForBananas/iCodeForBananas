"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/app/components/ui/button";
import { loadAnswers } from "./lib/answerLog";
import { weakSpots, type WeakSpot } from "./lib/weakSpots";

/**
 * The chords this player misses most, from their saved answers, with what
 * each is mistaken for and a round of just those. Signed out, nothing is
 * saved, and this says how to change that.
 */
export default function WeakSpots({ userId, onPractice }: { userId: string | null; onPractice: (chordIds: string[]) => void }) {
  const [spots, setSpots] = useState<WeakSpot[] | null>(null);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    loadAnswers(userId).then((rows) => {
      if (!cancelled) setSpots(rows ? weakSpots(rows) : []);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  if (!userId) {
    return (
      <p className='text-base text-ink-muted'>
        <Link data-track='chord-practice.weak-spots.sign-in' href='/login?returnTo=%2Fmusic%2Fchord-practice' className='font-semibold text-primary-text underline underline-offset-2'>
          Sign in
        </Link>{" "}
        to keep your answers and see the chords you miss most.
      </p>
    );
  }
  if (spots === null) return null;
  return <WeakSpotsList spots={spots} onPractice={onPractice} />;
}

/** The list itself, worst first, and a round of just those chords. */
export function WeakSpotsList({ spots, onPractice }: { spots: WeakSpot[]; onPractice: (chordIds: string[]) => void }) {
  return (
    <section data-track-view='chord-practice.weak-spots' className='flex flex-col gap-3 rounded-2xl border border-line-subtle bg-surface-raised p-4'>
      <h2 className='text-lg font-semibold'>Your weak spots</h2>
      {spots.length === 0 ? (
        <p className='text-base text-ink-muted'>Nothing missed yet. The chords you get wrong will show up here.</p>
      ) : (
        <>
          <ul className='flex flex-col divide-y divide-line-subtle'>
            {spots.map((s) => (
              <li key={s.chordId} className='flex items-baseline justify-between gap-3 py-2'>
                <span className='min-w-0'>
                  <span className='text-xl font-semibold'>{s.name}</span>
                  <span className='block text-sm text-ink-muted'>
                    {[
                      s.confusedWith && `Mixed up with ${s.confusedWith}`,
                      s.weakerAt && { "name-it": "harder to name", "find-it": "harder to find", "notes-it": "notes harder to recall" }[s.weakerAt],
                    ]
                      .filter(Boolean)
                      .join(", ")}
                  </span>
                </span>
                <span className='shrink-0 text-base tabular-nums text-ink-muted'>
                  {s.attempts - s.misses} of {s.attempts} right
                </span>
              </li>
            ))}
          </ul>
          <Button data-track='chord-practice.weak-spots.practice' variant='primary' size='xl' className='self-start' onClick={() => onPractice(spots.map((s) => s.chordId))}>
            Practice these
          </Button>
        </>
      )}
    </section>
  );
}
