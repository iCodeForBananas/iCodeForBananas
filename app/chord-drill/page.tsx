import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import ChordDrillClient from "./ChordDrillClient";

export const metadata = toolMetadata("/chord-drill");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/chord-drill' />
      <ChordDrillClient />
    </>
  );
}
