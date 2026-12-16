import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import VoiceRange from "./page-client";

export const metadata = toolMetadata("/music/voice-range");

export default function VoiceRangePage() {
  return (
    <>
      <ToolJsonLd path='/music/voice-range' />
      <VoiceRange />
    </>
  );
}
