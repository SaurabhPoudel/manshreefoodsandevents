import "server-only";
import { and, eq, isNotNull, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { npr } from "@/lib/format";
import { couponDiscount, couponProblem, normalizeCode, type CouponRule } from "@/lib/coupon-math";

type Tx = Parameters<Parameters<ReturnType<typeof db>["transaction"]>[0]>[0];
export type CouponRow = typeof s.coupons.$inferSelect;

export type CouponCheck =
  | { ok: true; coupon: CouponRow; code: string; discount: number }
  | { ok: false; error: string };

/**
 * Validates a code for an order and works out its discount.
 * Per-customer limits and first-order-only codes need the phone number; without it they are checked at order time.
 */
export async function checkCoupon(
  tenantId: string,
  rawCode: string,
  o: { subtotal: number; deliveryFee: number; channel: "online" | "counter"; fulfilment?: string; phone?: string | null; nowMs: number },
): Promise<CouponCheck> {
  const code = normalizeCode(rawCode);
  if (!code) return { ok: false, error: "Enter a code." };
  const [c] = await db()
    .select()
    .from(s.coupons)
    .where(and(eq(s.coupons.tenantId, tenantId), eq(s.coupons.code, code)));
  if (!c) return { ok: false, error: "That code isn't valid." };
  const problem = couponProblem(c as CouponRule, o, npr);
  if (problem) return { ok: false, error: problem };
  if (o.phone && (c.perCustomerLimit != null || c.firstOrderOnly)) {
    const [mine] = await db()
      .select({ uses: sql<number>`sum(case when ${s.orders.couponCode} = ${code} then 1 else 0 end)`, orders: sql<number>`count(*)` })
      .from(s.orders)
      .where(and(eq(s.orders.tenantId, tenantId), eq(s.orders.phone, o.phone), ne(s.orders.status, "cancelled")));
    if (c.firstOrderOnly && Number(mine?.orders ?? 0) > 0) return { ok: false, error: "This code is for your first order only." };
    if (c.perCustomerLimit != null && Number(mine?.uses ?? 0) >= c.perCustomerLimit) {
      return { ok: false, error: c.perCustomerLimit === 1 ? "You've already used this code." : "You've used this code the maximum number of times." };
    }
  }
  const discount = couponDiscount(c, o.subtotal, o.deliveryFee);
  if (discount <= 0) return { ok: false, error: "This code doesn't take anything off this order." };
  return { ok: true, coupon: c, code, discount };
}

/** Counts one use inside the order's transaction. Fails if the last use was taken a moment ago by someone else. */
export async function claimCoupon(tx: Tx, couponId: string): Promise<boolean> {
  const [r] = await tx
    .update(s.coupons)
    .set({ usedCount: sql`${s.coupons.usedCount} + 1` })
    .where(and(eq(s.coupons.id, couponId), sql`(${s.coupons.usageLimit} is null or ${s.coupons.usedCount} < ${s.coupons.usageLimit})`));
  return r.affectedRows > 0;
}

/** Gives a use back when an order with a code is cancelled. */
export async function releaseCoupon(tenantId: string, code: string | null) {
  if (!code) return;
  await db()
    .update(s.coupons)
    .set({ usedCount: sql`greatest(${s.coupons.usedCount} - 1, 0)` })
    .where(and(eq(s.coupons.tenantId, tenantId), eq(s.coupons.code, code)));
}

/** Codes marked "show on checkout" that are live right now. */
export async function publicCoupons(tenantId: string, nowMs = Date.now()) {
  const rows = await db()
    .select()
    .from(s.coupons)
    .where(and(eq(s.coupons.tenantId, tenantId), eq(s.coupons.isPublic, true), eq(s.coupons.active, true), ne(s.coupons.channel, "counter")));
  return rows.filter(
    (c) => (!c.startsAt || c.startsAt.getTime() <= nowMs) && (!c.endsAt || c.endsAt.getTime() >= nowMs) && (c.usageLimit == null || c.usedCount < c.usageLimit),
  );
}

export async function listCoupons(tenantId: string) {
  const [rows, sales] = await Promise.all([
    db().select().from(s.coupons).where(eq(s.coupons.tenantId, tenantId)).orderBy(sql`${s.coupons.active} desc`, sql`${s.coupons.createdAt} desc`),
    db()
      .select({ code: s.orders.couponCode, orders: sql<number>`count(*)`, discount: sql<number>`coalesce(sum(${s.orders.discount}),0)`, revenue: sql<number>`coalesce(sum(${s.orders.total}),0)` })
      .from(s.orders)
      .where(and(eq(s.orders.tenantId, tenantId), isNotNull(s.orders.couponCode), ne(s.orders.status, "cancelled")))
      .groupBy(s.orders.couponCode),
  ]);
  const by = new Map(sales.map((r) => [r.code, r]));
  return rows.map((c) => {
    const r = by.get(c.code);
    return { ...c, orders: Number(r?.orders ?? 0), discountGiven: Number(r?.discount ?? 0), revenue: Number(r?.revenue ?? 0) };
  });
}
