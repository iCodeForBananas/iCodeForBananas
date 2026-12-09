import { NextResponse } from "next/server";
import { aiCatalog } from "@/app/lib/mcpCard";

export const dynamic = "force-static";

// Reached as /.well-known/ai-catalog.json (see the rewrite in next.config.ts).
export function GET() {
  return new NextResponse(JSON.stringify(aiCatalog(), null, 2), {
    headers: {
      "Content-Type": "application/ai-catalog+json",
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
