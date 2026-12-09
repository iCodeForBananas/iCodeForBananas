import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import ChordInversionsPage from "./ChordInversionsPage";

export const metadata = toolMetadata("/chord-inversions");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/chord-inversions' />
      <ChordInversionsPage />
    </>
  );
}
