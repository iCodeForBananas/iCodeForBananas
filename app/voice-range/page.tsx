import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import VoiceRange from "./page-client";

export const metadata = toolMetadata("/voice-range");

export default function VoiceRangePage() {
  return (
    <>
      <ToolJsonLd path='/voice-range' />
      <VoiceRange />
    </>
  );
}
