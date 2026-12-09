import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import BrainyBloomPage from "./BrainyBloomPage";

export const metadata = toolMetadata("/brainy-bloom");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/brainy-bloom' />
      <BrainyBloomPage />
    </>
  );
}
