import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import Tool from "./page-client";

export const metadata = toolMetadata("/scale-tool");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/scale-tool' />
      <Tool />
    </>
  );
}
