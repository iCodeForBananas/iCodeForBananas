import type { Metadata } from "next";
import SpaceSpellingClient from "./SpaceSpellingClient";

const description =
  "A space-themed spelling game for kids in kindergarten through grade 3. It starts on two-letter words and climbs to longer, harder words as each skill is mastered. No ads, no accounts, progress stays on this device.";

export const metadata: Metadata = {
  alternates: { canonical: "/space-spelling" },
  title: "Space Spelling",
  description,
  keywords: ["spelling game", "kids spelling", "kindergarten", "first grade", "second grade", "third grade", "phonics", "spaced repetition"],
  openGraph: { title: "Space Spelling", description, type: "website" },
};

export default function SpaceSpellingPage() {
  return <SpaceSpellingClient />;
}
