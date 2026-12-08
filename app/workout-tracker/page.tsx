import type { Metadata } from "next";
import WorkoutTrackerContent from './WorkoutTrackerContent';

export const metadata: Metadata = {
  alternates: { canonical: "/workout-tracker" },
  title: "Workout Tracker",
  description: "Track your lifts and bodyweight exercises over time. Log sets and reps and visualize your strength gains.",
  keywords: ["workout tracker", "fitness", "strength training", "exercise log", "progressive overload"],
  openGraph: {
    title: "Workout Tracker",
    description: "Track your lifts and bodyweight exercises over time. Log sets and reps and visualize your strength gains.",
    type: "website",
  },
};

export default function WorkoutTrackerPage() {
  return <WorkoutTrackerContent />;
}
