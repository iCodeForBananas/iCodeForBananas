import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import TimerContent from "./TimerContent";

export const metadata = toolMetadata("/workout/timer");

export default function TimerPage() {
  return (
    <>
      <ToolJsonLd path='/workout/timer' />
      <TimerContent />
    </>
  );
}
