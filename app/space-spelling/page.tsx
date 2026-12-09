import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import SpaceSpellingClient from "./SpaceSpellingClient";

export const metadata = toolMetadata("/space-spelling");

export default function SpaceSpellingPage() {
  return (
    <>
      <ToolJsonLd path='/space-spelling' />
      <SpaceSpellingClient />
    </>
  );
}
