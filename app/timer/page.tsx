import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import TimerContent from "./TimerContent";

export const metadata = toolMetadata("/timer");

export default function TimerPage() {
  return (
    <>
      <ToolJsonLd path='/timer' />
      <TimerContent />
    </>
  );
}
