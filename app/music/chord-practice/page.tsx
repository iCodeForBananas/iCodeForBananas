import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import ChordPracticeClient from "./ChordPracticeClient";

export const metadata = toolMetadata("/music/chord-practice");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/music/chord-practice' />
      <ChordPracticeClient />
    </>
  );
}
