import type { Metadata } from "next";
import LearningProgressClient from "./LearningProgressClient";

export const metadata: Metadata = {
  alternates: { canonical: "/education/learning-progress" },
  title: "Learning Progress",
  description: "How a learner is growing in Space Math and Letter Monster: skills mastered over time, daily practice, and where every skill stands.",
  robots: { index: false },
};

export default function LearningProgressPage() {
  return <LearningProgressClient />;
}
