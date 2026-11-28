import type { Metadata } from "next";
import RecorderContent from "./RecorderContent";

export const metadata: Metadata = {
  title: "Recorder",
  description: "Record both inputs of a USB audio interface like the Focusrite Scarlett 2i2 straight to WAV files.",
  keywords: ["recorder", "audio interface", "Scarlett 2i2", "WAV", "record guitar", "record vocals"],
  openGraph: {
    title: "Recorder",
    description: "Record both inputs of a USB audio interface like the Focusrite Scarlett 2i2 straight to WAV files.",
    type: "website",
  },
};

export default function RecorderPage() {
  return <RecorderContent />;
}
