import type { Metadata } from "next";
import { pageMetadata } from "@/app/lib/seo";
import WorkspaceLanding, { workspaceTools } from "@/app/components/workspace/WorkspaceLanding";

export const metadata: Metadata = pageMetadata({
  path: "/workout",
  title: "Workout Tracker and Rest Timer",
  description: "Log your lifts and bodyweight work, watch your strength grow, and time your rest between sets. Free, in the browser, installable as its own app.",
});

export default function WorkoutPage() {
  return (
    <WorkspaceLanding
      id='workout'
      headline='Lift, log it, rest, repeat.'
      lede='Track every session, see your strength gains charted, and know which lift is due next. A full-screen rest timer keeps the gaps honest.'
      cta={{ href: "/workout/timer", label: "Open the rest timer" }}
      tools={workspaceTools("workout")}
    />
  );
}
