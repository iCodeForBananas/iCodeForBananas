"use client";

import dynamic from "next/dynamic";

// Like Space Math, the game reads its save from localStorage while it
// renders, so it has no server render to hydrate against.
const SpaceSpellingApp = dynamic(() => import("./SpaceSpellingApp"), { ssr: false });

export default function SpaceSpellingClient() {
  return (
    <div className='flex-1 min-h-0 flex flex-col bg-[oklch(0.1468_0.007_258.37)]'>
      <SpaceSpellingApp />
    </div>
  );
}
