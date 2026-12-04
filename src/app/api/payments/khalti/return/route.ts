import { NextResponse, type NextRequest } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { khaltiLookup } from "@/lib/payments/khalti";
import { markPaid, markPaymentFailed } from "@/lib/orders";
import { siteUrl } from "@/lib/format";

/** Khalti sends the customer back here. We never trust the query string: we confirm with Khalti's lookup API. */
export async function GET(req: NextRequest) {
  const pidx = req.nextUrl.searchParams.get("pidx");
  const orderId = req.nextUrl.searchParams.get("purchase_order_id");
  if (!pidx || !orderId) return NextResponse.redirect(siteUrl("/"));

  const [order] = await db().select().from(s.orders).where(eq(s.orders.id, orderId));
  if (!order) return NextResponse.redirect(siteUrl("/"));
  const page = siteUrl(`/order/${order.trackingToken}`);
  if (order.paymentRef !== pidx) return NextResponse.redirect(`${page}?payment=error`);

  try {
    const result = await khaltiLookup(pidx);
    if (result.status === "Completed" && Number(result.total_amount) === order.total * 100) {
      await markPaid(order.id, result.transaction_id ?? pidx);
      return NextResponse.redirect(`${page}?placed=1`);
    }
    if (["Expired", "User canceled", "Failed"].includes(result.status)) {
      await markPaymentFailed(order.id);
      return NextResponse.redirect(`${page}?payment=failed`);
    }
    return NextResponse.redirect(page);
  } catch (err) {
    console.error("[khalti]", err);
    return NextResponse.redirect(`${page}?payment=error`);
  }
}
