import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/format";

export async function GET(req: NextRequest) {
  const raw = req.nextUrl.searchParams.get("t");
  const token = raw && /^[\w-]{16,64}$/.test(raw) ? raw : null;
  return NextResponse.redirect(token ? siteUrl(`/order/${encodeURIComponent(token)}?payment=failed`) : siteUrl("/"));
}
