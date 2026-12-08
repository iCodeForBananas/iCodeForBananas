import type { Metadata } from "next";
import { Suspense } from "react";
import RecorderContent from "./RecorderContent";
import RecorderRoute from "./RecorderRoute";

export const metadata: Metadata = {
  alternates: { canonical: "/recorder" },
  title: "Recorder",
  description: "Record both inputs of a USB audio interface like the Focusrite Scarlett 2i2 straight to WAV files.",
  keywords: ["recorder", "audio interface", "Scarlett 2i2", "WAV", "record guitar", "record vocals"],
  openGraph: {
    title: "Recorder",
    description: "Record both inputs of a USB audio interface like the Focusrite Scarlett 2i2 straight to WAV files.",
    type: "website",
  },
};

// The ?song= is read in the browser (see RecorderRoute), so the page itself
// stays static and is served from the CDN.
export default function RecorderPage() {
  return (
    <Suspense fallback={<RecorderContent />}>
      <RecorderRoute />
    </Suspense>
  );
}
