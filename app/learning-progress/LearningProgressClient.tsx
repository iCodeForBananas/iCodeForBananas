"use client";

import dynamic from "next/dynamic";

// The history lives in localStorage, so there is nothing to render on the server.
const LearningProgressContent = dynamic(() => import("./LearningProgressContent"), { ssr: false });

export default function LearningProgressClient() {
  return <LearningProgressContent />;
}
