import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import Tuner from "./page-client";

export const metadata = toolMetadata("/tuner");

export default function TunerPage() {
  return (
    <>
      <ToolJsonLd path='/tuner' />
      <Tuner />
    </>
  );
}
