import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import FretboardArchitect from "./FretboardArchitect";

export const metadata = toolMetadata("/fretboard-architect");

export default function FretboardArchitectPage() {
  return (
    <>
      <ToolJsonLd path='/fretboard-architect' />
      <FretboardArchitect />
    </>
  );
}
