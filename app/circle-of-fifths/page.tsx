import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import Tool from "./page-client";

export const metadata = toolMetadata("/circle-of-fifths");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/circle-of-fifths' />
      <Tool />
    </>
  );
}
