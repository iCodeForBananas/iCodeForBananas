import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import SpaceMathClient from "./SpaceMathClient";

export const metadata = toolMetadata("/education/space-math");

export default function SpaceMathPage() {
  return (
    <>
      <ToolJsonLd path='/education/space-math' />
      <SpaceMathClient />
    </>
  );
}
