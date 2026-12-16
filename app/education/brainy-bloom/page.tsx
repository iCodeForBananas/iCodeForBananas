import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import BrainyBloomPage from "./BrainyBloomPage";

export const metadata = toolMetadata("/education/brainy-bloom");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/education/brainy-bloom' />
      <BrainyBloomPage />
    </>
  );
}
