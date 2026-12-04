import { NextResponse, type NextRequest } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { esewaDecode, esewaStatus } from "@/lib/payments/esewa";
import { markPaid } from "@/lib/orders";
import { siteUrl } from "@/lib/format";
import { getTenantId } from "@/lib/data";

/** eSewa redirects here with a signed, base64 `data` payload. We verify the signature and re-check status server-to-server. */
export async function GET(req: NextRequest) {
  const data = req.nextUrl.searchParams.get("data");
  const decoded = data ? esewaDecode(data) : null;
  if (!decoded) return NextResponse.redirect(siteUrl("/"));

  const tenantId = await getTenantId();
  if (!tenantId) return NextResponse.redirect(siteUrl("/"));
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), eq(s.orders.paymentRef, String(decoded.transaction_uuid))));
  if (!order) return NextResponse.redirect(siteUrl("/"));
  const page = siteUrl(`/order/${order.trackingToken}`);

  try {
    const paidAmount = Number(String(decoded.total_amount).replace(/,/g, ""));
    if (order.paymentMethod !== "esewa" || decoded.status !== "COMPLETE" || paidAmount !== order.total) return NextResponse.redirect(`${page}?payment=error`);
    const check = await esewaStatus({ totalRupees: order.total, transactionUuid: decoded.transaction_uuid });
    if (check.status === "COMPLETE") {
      await markPaid(order.id, check.refId ?? decoded.transaction_code);
      return NextResponse.redirect(`${page}?placed=1`);
    }
    return NextResponse.redirect(`${page}?payment=error`);
  } catch (err) {
    console.error("[esewa]", err);
    return NextResponse.redirect(`${page}?payment=error`);
  }
}
