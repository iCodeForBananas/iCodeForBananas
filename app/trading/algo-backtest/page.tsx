import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import AlgoBacktestPage from "./page-client";

export const metadata = toolMetadata("/trading/algo-backtest");

export default function Page() {
  return (
    <>
      <ToolJsonLd path='/trading/algo-backtest' />
      <AlgoBacktestPage />
    </>
  );
}
