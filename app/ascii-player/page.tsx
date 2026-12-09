import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import AsciiPlayerPage from "./AsciiPlayerPage";

export const metadata = toolMetadata("/ascii-player");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/ascii-player' />
      <AsciiPlayerPage />
    </>
  );
}
