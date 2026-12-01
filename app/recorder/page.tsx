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

export default async function RecorderPage({
  searchParams,
}: {
  searchParams: Promise<{ song?: string | string[] }>;
}) {
  const { song } = await searchParams;
  return <RecorderContent songId={typeof song === "string" && song ? song : undefined} />;
}
