"use client";

import dynamic from "next/dynamic";

// The practice reads its saved range from localStorage while it renders, so it
// has no server render to hydrate against.
const ChordPractice = dynamic(() => import("./ChordPractice"), { ssr: false });

export default function ChordPracticeClient() {
  return <ChordPractice />;
}
