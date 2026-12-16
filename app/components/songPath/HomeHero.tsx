"use client";

import dynamic from "next/dynamic";
import { useLeadSheetLibrary } from "@/app/music/songwriter/useLibrary";

// Neither renders until auth has answered, so their code (and the progression
// catalog SongPath carries) loads alongside that check instead of with the page.
const holdSpace = () => <div className='min-h-[28rem]' aria-busy='true' />;
const Pipeline = dynamic(() => import("./Pipeline"), { loading: holdSpace });
const SongPath = dynamic(() => import("./SongPath"), { loading: holdSpace });

/**
 * The top of the home page. A songwriter with songs sees them as a pipeline;
 * anyone else (signed out, or nothing written yet) gets the four-step path.
 * Until auth and the list have answered it holds the space, so a returning
 * visitor does not see the first-visit path flash past.
 */
export default function HomeHero() {
  const { user, authLoading, listReady, sheets, setFinished } = useLeadSheetLibrary();

  if (authLoading || (user && !listReady)) {
    return <div className='min-h-[28rem]' aria-busy='true' />;
  }

  if (user && sheets.length > 0) {
    return <Pipeline sheets={sheets} onFinished={(s, f) => void setFinished(s, f)} />;
  }

  return (
    <div className='flex flex-col gap-4'>
      <div>
        <p className='font-display text-12 font-semibold uppercase tracking-[0.18em] text-primary-text'>
          Music tools for the browser
        </p>
        <h1 className='font-display text-32 font-semibold leading-tight tracking-tight sm:text-48'>
          Write a song <span className='text-primary-text'>in four steps.</span>
        </h1>
        <p className='mt-2 max-w-xl text-16 text-ink-muted'>
          Pick a feeling, hear some chords for it, write a line, sing it. Nothing to install.
        </p>
      </div>
      <SongPath />
    </div>
  );
}
