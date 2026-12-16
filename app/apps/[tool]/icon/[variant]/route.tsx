import { ImageResponse } from "next/og";
import { toolApps, iconLetters, toolApp } from "@/app/lib/toolApps";

// A tool app's home-screen icon, drawn at build time: its letters on its
// workspace's color. "maskable" fills the square and keeps the letters inside
// the middle 80%, which is all a launcher promises to show.
const VARIANTS = ["192", "512", "maskable"] as const;

export const dynamicParams = false;
export const generateStaticParams = () => toolApps().flatMap((a) => VARIANTS.map((variant) => ({ tool: a.slug, variant })));

export async function GET(_request: Request, { params }: { params: Promise<{ tool: string; variant: string }> }) {
  const { tool, variant } = await params;
  const app = toolApp(tool);
  if (!app || !(VARIANTS as readonly string[]).includes(variant)) return new Response("Not found", { status: 404 });
  const size = variant === "192" ? 192 : 512;
  const maskable = variant === "maskable";
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: app.color,
          borderRadius: maskable ? 0 : size * 0.22,
          color: "#111110",
          fontSize: size * (maskable ? 0.34 : 0.42),
          fontWeight: 700,
          letterSpacing: -size * 0.01,
        }}
      >
        {iconLetters(app.tool.name)}
      </div>
    ),
    { width: size, height: size },
  );
}
