import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import FretboardArchitect from "./FretboardArchitect";

export const metadata = toolMetadata("/music/fretboard-architect");

export default function FretboardArchitectPage() {
  return (
    <>
      <ToolJsonLd path='/music/fretboard-architect' />
      <FretboardArchitect />
    </>
  );
}
