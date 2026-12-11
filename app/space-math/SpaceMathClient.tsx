"use client";

import dynamic from "next/dynamic";

// The game reads its save from localStorage while it renders, so it has no
// server render to hydrate against.
const SpaceMathApp = dynamic(() => import("./SpaceMathApp"), { ssr: false });

export default function SpaceMathClient() {
  return (
    <div data-track-view='space-math.page' className='flex-1 min-h-0 flex flex-col bg-[oklch(0.1468_0.007_258.37)]'>
      <SpaceMathApp />
    </div>
  );
}
