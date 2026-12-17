import { NextRequest, NextResponse } from "next/server";
import { getOwnerBackend } from "@/app/lib/ownerBackend";
import { loadTradingReviewData } from "@/app/lib/tradingReviewData";
import { sendTradingReview } from "@/app/lib/tradingReviewEmail";
import { deployPaperStrategy, pausePaperStrategy, removePaperStrategy } from "@/app/lib/tradingAgent";
import type { EquityCurveRow } from "@/app/lib/tradingEquity";
import { filterDeployments, tradingStats } from "@/app/lib/tradingStats";
import { songDetail, songSummary, withLabel } from "@/app/music/songwriter/mcpSong";
import { MCP_SERVER, MCP_TOOLS as TOOLS, WORKOUT_DEFAULT_LIMIT, WORKOUT_MAX_LIMIT } from "@/app/lib/mcpTools";
import { SITE_URL } from "@/app/lib/site";

export const dynamic = "force-dynamic";

// No auth of any kind — this endpoint must be callable unauthenticated by
// remote MCP clients (e.g. claude.ai connectors), hence the CORS headers below.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version",
};

// Public MCP server over the lead_sheets and workout_logs tables and the live
// paper-trading data. Read-only, except the trading agent's tools
// (send_trading_review, deploy/pause/remove_paper_strategy), which need its
// token and only touch paper trading (app/lib/tradingAgent.ts). It signs as service_role for the owner
// (app/lib/ownerBackend.ts), so each query filters by ownerId itself.

async function callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
  // Needs no database: SES only.
  if (name === "send_trading_review") return sendTradingReview(args);

  const { db, ownerId } = await getOwnerBackend();

  if (name === "get_songs") {
    const { data, error } = await db
      .from("lead_sheets")
      .select("*")
      .eq("user_id", ownerId)
      // Public songs only: this endpoint has no login, so anything it returns
      // is readable by anyone. Private and unlisted songs stay out.
      .eq("visibility", "public")
      .order("title", { ascending: true });
    if (error) throw error;
    const label = typeof args.label === "string" ? args.label : undefined;
    return withLabel((data ?? []) as Record<string, unknown>[], label).map(songSummary);
  }

  if (name === "get_song") {
    const id = args.id;
    if (typeof id !== "string" || !id) throw new Error("id is required");
    const { data, error } = await db
      .from("lead_sheets")
      .select("*")
      .eq("id", id)
      .eq("user_id", ownerId)
      .eq("visibility", "public")
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("No public song with that id");
    return songDetail(data as Record<string, unknown>);
  }

  if (name === "get_workouts") {
    // The owner's log only. workout_logs is per user (RLS), but the service
    // role bypasses RLS, so the filter has to be explicit here.
    const rawLimit = args.limit;
    const limit =
      rawLimit === undefined
        ? WORKOUT_DEFAULT_LIMIT
        : Math.min(Math.max(Math.trunc(Number(rawLimit)) || WORKOUT_DEFAULT_LIMIT, 1), WORKOUT_MAX_LIMIT);

    let query = db
      .from("workout_logs")
      .select("id, exercise, date, weight, created_at")
      .eq("user_id", ownerId)
      // date is the day it was performed; created_at breaks ties within a day
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(limit);

    if (typeof args.exercise === "string" && args.exercise) query = query.ilike("exercise", args.exercise);
    if (typeof args.since === "string" && args.since) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(args.since)) throw new Error("since must be a YYYY-MM-DD date");
      query = query.gte("date", args.since);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data ?? []).map((row) => ({ ...row, weight_unit: "lbs" }));
  }

  if (name === "get_trading_stats") {
    // The same RPC /trading/trading-leaderboard reads: one row per deployment that
    // reported in the last 7 days, with its equity curve. Signed-in callers
    // get their own; the service role has no session, so it names the owner.
    const { data, error } = await db.rpc("trading_equity_curves", { p_user_id: ownerId });
    if (error) throw error;
    const deployment = typeof args.deployment === "string" ? args.deployment : undefined;
    const rows = filterDeployments((data ?? []) as EquityCurveRow[], deployment);
    return tradingStats(rows, Date.now(), args.include_equity_curve === true);
  }

  if (name === "get_trading_review_data") {
    return loadTradingReviewData({ db, ownerId }, { fillDays: args.fill_days, deployment: args.deployment });
  }

  if (name === "deploy_paper_strategy") return deployPaperStrategy({ db, ownerId }, args);
  if (name === "pause_paper_strategy") return pausePaperStrategy({ db, ownerId }, args);
  if (name === "remove_paper_strategy") return removePaperStrategy({ db, ownerId }, args);

  throw new Error(`Unknown tool: ${name}`);
}

// ── JSON-RPC / MCP plumbing ─────────────────────────────────────────────────

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Record<string, unknown> };
}

function rpcResult(id: string | number | null | undefined, result: unknown) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, result }, { headers: CORS_HEADERS });
}

function rpcError(id: string | number | null | undefined, code: number, message: string) {
  return NextResponse.json({ jsonrpc: "2.0", id: id ?? null, error: { code, message } }, { headers: CORS_HEADERS });
}

export async function GET(request: NextRequest) {
  const accept = request.headers.get("accept") ?? "";
  if (!accept.includes("text/event-stream")) {
    return NextResponse.json(
      {
        name: MCP_SERVER.name,
        title: MCP_SERVER.title,
        version: MCP_SERVER.version,
        description: MCP_SERVER.description,
        protocol: `MCP/${MCP_SERVER.protocolVersion}`,
        transport: "streamable-http",
        documentation: `${SITE_URL}/mcp`,
        serverCard: `${SITE_URL}/api/mcp/server-card`,
      },
      { headers: CORS_HEADERS }
    );
  }

  // Streamable HTTP transport — open SSE channel
  const sessionId = request.headers.get("mcp-session-id") ?? crypto.randomUUID();
  let intervalId: ReturnType<typeof setInterval>;
  const stream = new ReadableStream({
    start(controller) {
      const enc = new TextEncoder();
      controller.enqueue(enc.encode(": connected\n\n"));
      intervalId = setInterval(() => {
        try {
          controller.enqueue(enc.encode(": keep-alive\n\n"));
        } catch {
          clearInterval(intervalId);
        }
      }, 15000);
    },
    cancel() {
      clearInterval(intervalId);
    },
  });

  return new NextResponse(stream, {
    headers: {
      ...CORS_HEADERS,
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
      "Mcp-Session-Id": sessionId,
    },
  });
}

export async function OPTIONS() {
  return new NextResponse(null, {
    status: 204,
    headers: {
      ...CORS_HEADERS,
      "Access-Control-Allow-Headers": "Content-Type, Authorization, Mcp-Session-Id, Mcp-Protocol-Version, Accept",
    },
  });
}

export async function POST(request: NextRequest) {
  let body: JsonRpcRequest;
  try {
    body = await request.json();
  } catch {
    return rpcError(null, -32700, "Parse error");
  }

  const { id, method, params } = body;

  // Notifications carry no id and get no response body.
  if (id === undefined) {
    return new NextResponse(null, { status: 202, headers: CORS_HEADERS });
  }

  if (method === "initialize") {
    return rpcResult(id, {
      protocolVersion: MCP_SERVER.protocolVersion,
      capabilities: { tools: {} },
      // title, websiteUrl and icons are what a client shows in its connector
      // list; older clients ignore the fields they don't know.
      serverInfo: {
        name: MCP_SERVER.name,
        title: MCP_SERVER.title,
        version: MCP_SERVER.version,
        websiteUrl: `${SITE_URL}/mcp`,
        icons: [{ src: `${SITE_URL}/icons/icon-192.png`, mimeType: "image/png", sizes: ["192x192"] }],
      },
      instructions: MCP_SERVER.instructions,
    });
  }

  if (method === "tools/list") {
    return rpcResult(id, { tools: TOOLS });
  }

  if (method === "tools/call") {
    const name = params?.name;
    const args = params?.arguments ?? {};
    if (!name) return rpcError(id, -32602, "Missing tool name");
    try {
      const result = await callTool(name, args);
      return rpcResult(id, { content: [{ type: "text", text: JSON.stringify(result) }] });
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      return rpcResult(id, {
        content: [{ type: "text", text: JSON.stringify({ error: message }) }],
        isError: true,
      });
    }
  }

  return rpcError(id, -32601, `Method not found: ${method}`);
}
