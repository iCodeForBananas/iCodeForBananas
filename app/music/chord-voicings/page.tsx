import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import NoteShapesPage from "./NoteShapesPage";

export const metadata = toolMetadata("/music/chord-voicings");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/music/chord-voicings' />
      <NoteShapesPage />
    </>
  );
}
