import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import LeadSheetList from "./page-client";

export const metadata = toolMetadata("/songwriter");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/songwriter' />
      <LeadSheetList />
    </>
  );
}
