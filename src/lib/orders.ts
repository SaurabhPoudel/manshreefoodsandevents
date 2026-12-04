import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { notifyStaff, type OrderSummary } from "@/lib/notify";
import { countOrderForCustomer } from "@/lib/customers";
import { getTenantId } from "@/lib/data";

export type OrderStatus = (typeof s.orders.$inferSelect)["status"];
export type OrderRow = typeof s.orders.$inferSelect;
export type OrderItemRow = typeof s.orderItems.$inferSelect;

export const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "Order received",
  confirmed: "Confirmed",
  preparing: "Cooking",
  ready: "Ready for pickup",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export function newToken() {
  return randomBytes(18).toString("base64url");
}

export async function nextOrderNumber(tenantId: string, prefix = "MS") {
  // The upsert locks the counter row until the transaction ends, so concurrent orders never share a number.
  const value = await db().transaction(async (tx) => {
    await tx
      .insert(s.counters)
      .values({ tenantId, name: "order", value: 1001 })
      .onDuplicateKeyUpdate({ set: { value: sql`${s.counters.value} + 1` } });
    const [row] = await tx
      .select({ value: s.counters.value })
      .from(s.counters)
      .where(and(eq(s.counters.tenantId, tenantId), eq(s.counters.name, "order")));
    return row.value;
  });
  return `${prefix}-${value}`;
}

export async function getOrderByToken(token: string) {
  const tenantId = await getTenantId();
  if (!tenantId || typeof token !== "string" || token.length > 64) return null;
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), eq(s.orders.trackingToken, token)));
  if (!order) return null;
  const items = await db().select().from(s.orderItems).where(eq(s.orderItems.orderId, order.id));
  return { order, items };
}

export async function getOrderById(tenantId: string, id: string) {
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), eq(s.orders.id, id)));
  if (!order) return null;
  const items = await db().select().from(s.orderItems).where(eq(s.orderItems.orderId, order.id));
  return { order, items };
}

export function toSummary(order: OrderRow, items: OrderItemRow[]): OrderSummary {
  return {
    number: order.number,
    customerName: order.customerName,
    phone: order.phone,
    fulfilment: order.fulfilment,
    address: order.address,
    zoneName: order.zoneName,
    scheduledFor: order.scheduledFor,
    total: order.total,
    paymentMethod: order.paymentMethod,
    paymentStatus: order.paymentStatus,
    items: items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity })),
    notes: order.notes,
  };
}

/** Marks an order paid exactly once; returns true if this call changed it. */
export async function markPaid(orderId: string, ref: string) {
  const [result] = await db()
    .update(s.orders)
    // Status stays "new" so the kitchen screen rings for it like any other fresh order.
    .set({ paymentStatus: "paid", paymentRef: ref, updatedAt: new Date() })
    .where(and(eq(s.orders.id, orderId), sql`${s.orders.paymentStatus} <> 'paid'`));
  if (result.affectedRows > 0) {
    const [order] = await db().select().from(s.orders).where(eq(s.orders.id, orderId));
    const items = await db().select().from(s.orderItems).where(eq(s.orderItems.orderId, orderId));
    if (order) {
      await countOrderForCustomer(db(), order, 1);
      await notifyStaff("paid", toSummary(order, items));
    }
    return true;
  }
  return false;
}

export async function markPaymentFailed(orderId: string) {
  await db()
    .update(s.orders)
    .set({ paymentStatus: "failed", updatedAt: new Date() })
    .where(and(eq(s.orders.id, orderId), eq(s.orders.paymentStatus, "pending")));
}
