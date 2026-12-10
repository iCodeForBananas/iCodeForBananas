import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import WorkoutTrackerContent from './WorkoutTrackerContent';

export const metadata = toolMetadata("/workout-tracker");

export default function WorkoutTrackerPage() {
  return (
    <>
      <ToolJsonLd path='/workout-tracker' />
      <WorkoutTrackerContent />
    </>
  );
}
