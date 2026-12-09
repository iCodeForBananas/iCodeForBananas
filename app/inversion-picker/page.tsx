import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import InversionPickerPage from "./InversionPickerPage";

export const metadata = toolMetadata("/inversion-picker");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/inversion-picker' />
      <InversionPickerPage />
    </>
  );
}
