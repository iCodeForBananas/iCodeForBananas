import ToolJsonLd from "@/app/components/ToolJsonLd";
import { toolMetadata } from "@/app/lib/seo";
import { Suspense } from "react";
import RecorderContent from "./RecorderContent";
import RecorderRoute from "./RecorderRoute";

export const metadata = toolMetadata("/music/recorder");

// The ?song= is read in the browser (see RecorderRoute), so the page itself
// stays static and is served from the CDN.
export default function RecorderPage() {
  return (
    <>
      <ToolJsonLd path='/music/recorder' />
      <Suspense fallback={<RecorderContent />}>
        <RecorderRoute />
      </Suspense>
    </>
  );
}
