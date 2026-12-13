"use client";

import dynamic from "next/dynamic";

// The drill reads its saved range from localStorage while it renders, so it
// has no server render to hydrate against.
const ChordDrill = dynamic(() => import("./ChordDrill"), { ssr: false });

export default function ChordDrillClient() {
  return <ChordDrill />;
}
