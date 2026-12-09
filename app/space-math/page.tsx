import type { Metadata } from "next";
import SpaceMathClient from "./SpaceMathClient";

const description =
  "A space-themed math game for kids in kindergarten through grade 3. Spaced repetition picks what to practice next. No ads, no accounts, progress stays on this device.";

export const metadata: Metadata = {
  alternates: { canonical: "/space-math" },
  title: "Space Math",
  description,
  keywords: ["math game", "kids math", "kindergarten", "first grade", "second grade", "third grade", "spaced repetition"],
  openGraph: { title: "Space Math", description, type: "website" },
};

export default function SpaceMathPage() {
  return <SpaceMathClient />;
}
