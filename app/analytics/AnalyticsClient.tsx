"use client";

import dynamic from "next/dynamic";

// The events live in localStorage, so there is nothing to render on the server.
const AnalyticsContent = dynamic(() => import("./AnalyticsContent"), { ssr: false });

export default function AnalyticsClient() {
  return <AnalyticsContent />;
}
