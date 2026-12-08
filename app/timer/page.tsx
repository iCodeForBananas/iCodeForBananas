import type { Metadata } from "next";
import TimerContent from "./TimerContent";

export const metadata: Metadata = {
  alternates: { canonical: "/timer" },
  title: "Rest Timer",
  description: "A full-screen countdown for rest between sets, with 2:00, 1:30, 1:00 and 0:30 presets.",
  openGraph: {
    title: "Rest Timer",
    description: "A full-screen countdown for rest between sets, with 2:00, 1:30, 1:00 and 0:30 presets.",
    type: "website",
  },
};

export default function TimerPage() {
  return <TimerContent />;
}
