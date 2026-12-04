import "server-only";
import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const REFUND_METHODS = { cash: "Cash", qr: "QR / wallet transfer", bank: "Bank transfer", esewa: "eSewa", khalti: "Khalti", store_credit: "Store credit" } as const;
export type RefundMethod = keyof typeof REFUND_METHODS;

export async function refundsForOrder(orderId: string) {
  return db().select().from(s.orderRefunds).where(eq(s.orderRefunds.orderId, orderId)).orderBy(desc(s.orderRefunds.createdAt));
}

/** Refunds given in a period, for profit and loss. */
export async function refundTotal(tenantId: string, start: Date, end: Date) {
  const [r] = await db()
    .select({ total: sql<number>`coalesce(sum(${s.orderRefunds.amount}), 0)`.mapWith(Number), count: sql<number>`count(*)`.mapWith(Number) })
    .from(s.orderRefunds)
    .where(and(eq(s.orderRefunds.tenantId, tenantId), gte(s.orderRefunds.createdAt, start), lt(s.orderRefunds.createdAt, end)));
  return r ?? { total: 0, count: 0 };
}
