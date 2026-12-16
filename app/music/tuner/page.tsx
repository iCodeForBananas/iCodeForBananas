import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import Tuner from "./page-client";

export const metadata = toolMetadata("/music/tuner");

export default function TunerPage() {
  return (
    <>
      <ToolJsonLd path='/music/tuner' />
      <Tuner />
    </>
  );
}
