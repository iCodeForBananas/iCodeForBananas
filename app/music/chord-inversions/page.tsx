import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import ChordInversionsPage from "./ChordInversionsPage";

export const metadata = toolMetadata("/music/chord-inversions");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/music/chord-inversions' />
      <ChordInversionsPage />
    </>
  );
}
