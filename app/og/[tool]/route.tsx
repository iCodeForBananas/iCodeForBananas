import { ImageResponse } from "next/og";
import { TOOL_PAGES } from "@/app/lib/seo";
import { SITE_NAME } from "@/app/lib/site";

// One link preview per tool, drawn at build time: /og/tuner, /og/chord-finder.
// A page that sets its own openGraph drops the site-wide image, so each tool
// names this one (see pageMetadata in app/lib/seo.ts).
export const dynamicParams = false;
export const generateStaticParams = () => TOOL_PAGES.map((t) => ({ tool: t.path.split("/").pop()! }));

export async function GET(_request: Request, { params }: { params: Promise<{ tool: string }> }) {
  const { tool: slug } = await params;
  const tool = TOOL_PAGES.find((t) => t.path.split("/").pop() === slug);
  if (!tool) return new Response("Not found", { status: 404 });

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: 80,
          background: "#0f1114",
          color: "#f4f1ea",
        }}
      >
        <div style={{ fontSize: 40, color: "#f5b335", marginBottom: 24 }}>{SITE_NAME}</div>
        <div style={{ fontSize: 76, fontWeight: 700, lineHeight: 1.1 }}>{tool.title}</div>
        <div style={{ fontSize: 34, lineHeight: 1.35, marginTop: 28, color: "#a8a39a" }}>{tool.description}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
