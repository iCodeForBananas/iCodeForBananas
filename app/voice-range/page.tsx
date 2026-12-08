import type { Metadata } from "next";
import VoiceRange from "./page-client";

export const metadata: Metadata = {
  alternates: { canonical: "/voice-range" },
  title: "Voice Range Tester",
  description:
    "Find your vocal range in the browser: four short microphone tests give your lowest and highest notes, your comfortable range, and the keys your songs should be written in.",
  keywords: ["vocal range test", "voice range finder", "what key should I sing in", "find my vocal range", "singing range"],
  openGraph: {
    title: "Voice Range Tester",
    description: "Four short microphone tests find your vocal range and the keys that suit it.",
    type: "website",
  },
};

export default function VoiceRangePage() {
  return <VoiceRange />;
}
