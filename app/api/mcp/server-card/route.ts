import { createHash } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { SERVER_CARD_TYPE, serverCard } from "@/app/lib/mcpCard";

// Public, static metadata: the headers are the ones the Server Card
// extension asks a hosted card to send.
const BODY = JSON.stringify(serverCard(), null, 2);
const ETAG = `"${createHash("sha256").update(BODY).digest("hex").slice(0, 16)}"`;
const HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET",
  "Access-Control-Allow-Headers": "Content-Type, If-None-Match",
  "Access-Control-Expose-Headers": "ETag",
  "Cache-Control": "public, max-age=3600",
  ETag: ETAG,
};

export function GET(request: NextRequest) {
  if (request.headers.get("if-none-match") === ETAG) return new NextResponse(null, { status: 304, headers: HEADERS });
  return new NextResponse(BODY, { headers: { ...HEADERS, "Content-Type": SERVER_CARD_TYPE } });
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: HEADERS });
}
