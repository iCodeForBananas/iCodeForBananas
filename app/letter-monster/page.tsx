import type { Metadata } from "next";
import LetterMonsterClient from "./LetterMonsterClient";

const description =
  "A spelling game for kids in kindergarten through grade 3. It starts on two-letter words and climbs to longer, harder words as each skill is mastered. No ads, no accounts, progress stays on this device.";

export const metadata: Metadata = {
  alternates: { canonical: "/letter-monster" },
  title: "Letter Monster",
  description,
  keywords: ["spelling game", "kids spelling", "kindergarten", "first grade", "second grade", "third grade", "phonics", "spaced repetition"],
  openGraph: { title: "Letter Monster", description, type: "website" },
};

export default function LetterMonsterPage() {
  return <LetterMonsterClient />;
}
