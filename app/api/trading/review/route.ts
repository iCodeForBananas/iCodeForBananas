import { NextRequest, NextResponse } from "next/server";
import { getOwnerBackend } from "@/app/lib/ownerBackend";
import { loadTradingReviewData } from "@/app/lib/tradingReviewData";

export const dynamic = "force-dynamic";

// GET /api/trading/review: the same JSON as the MCP tool
// get_trading_review_data, for scripts and anything that isn't an MCP client.
// Public and read-only like the MCP server. Query: ?fill_days=30&deployment=AVGO
export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  try {
    const data = await loadTradingReviewData(await getOwnerBackend(), {
      fillDays: q.get("fill_days") ?? undefined,
      deployment: q.get("deployment") ?? undefined,
    });
    return NextResponse.json(data, { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" } });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
