import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import Tool from "./page-client";

export const metadata = toolMetadata("/music/progressions");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/music/progressions' />
      <Tool />
    </>
  );
}
