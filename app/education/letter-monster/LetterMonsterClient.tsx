"use client";

import dynamic from "next/dynamic";

// Like Space Math, the game reads its save from localStorage while it
// renders, so it has no server render to hydrate against.
const LetterMonsterApp = dynamic(() => import("./LetterMonsterApp"), { ssr: false });

export default function LetterMonsterClient() {
  return (
    <div data-track-view='letter-monster.page' className='flex-1 min-h-0 flex flex-col bg-[oklch(0.1468_0.007_258.37)]'>
      <LetterMonsterApp />
    </div>
  );
}
