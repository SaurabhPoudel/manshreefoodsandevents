import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/format";

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("t");
  return NextResponse.redirect(token ? siteUrl(`/order/${encodeURIComponent(token)}?payment=failed`) : siteUrl("/"));
}
