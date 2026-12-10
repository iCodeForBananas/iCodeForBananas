import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import SpaceMathClient from "./SpaceMathClient";

export const metadata = toolMetadata("/space-math");

export default function SpaceMathPage() {
  return (
    <>
      <ToolJsonLd path='/space-math' />
      <SpaceMathClient />
    </>
  );
}
