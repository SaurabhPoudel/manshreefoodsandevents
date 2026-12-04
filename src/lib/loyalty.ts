import "server-only";
import { and, eq, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getSettings } from "@/lib/data";
import { pointsEarned } from "@/lib/loyalty-math";
import type { OrderRow } from "@/lib/orders";

type Db = ReturnType<typeof db>;
type Tx = Db | Parameters<Parameters<Db["transaction"]>[0]>[0];

async function addPoints(tx: Tx, e: { tenantId: string; customerId: string; orderId: string | null; kind: "earn" | "redeem" | "adjust"; points: number; note?: string; by?: string }) {
  if (!e.points) return;
  await tx
    .update(s.customers)
    .set({ points: sql`greatest(${s.customers.points} + ${e.points}, 0)`, updatedAt: new Date() })
    .where(eq(s.customers.id, e.customerId));
  await tx.insert(s.loyaltyLedger).values({
    tenantId: e.tenantId,
    customerId: e.customerId,
    orderId: e.orderId,
    kind: e.kind,
    points: e.points,
    note: e.note ?? null,
    createdBy: e.by ?? null,
  });
}

/** Net points an order has earned so far (earned minus taken back). */
async function earnedSoFar(tx: Tx, orderId: string) {
  const [r] = await tx
    .select({ n: sql<number>`coalesce(sum(${s.loyaltyLedger.points}), 0)` })
    .from(s.loyaltyLedger)
    .where(and(eq(s.loyaltyLedger.orderId, orderId), eq(s.loyaltyLedger.kind, "earn")));
  return Number(r?.n ?? 0);
}

/**
 * Keeps an order's earned points in step with whether it counts as a sale: called wherever the order is
 * added to (+1) or removed from (-1) the customer's totals. Safe to call twice: it never earns an order twice.
 */
export async function syncEarnedPoints(tx: Tx, order: Pick<OrderRow, "id" | "tenantId" | "customerId" | "total" | "deliveryFee" | "number">, delta: 1 | -1) {
  if (!order.customerId) return;
  const so = await earnedSoFar(tx, order.id);
  if (delta > 0 && so <= 0) {
    const { loyalty } = await getSettings();
    const pts = pointsEarned(loyalty, order);
    if (pts > 0) await addPoints(tx, { tenantId: order.tenantId, customerId: order.customerId, orderId: order.id, kind: "earn", points: pts, note: `Order ${order.number}` });
  } else if (delta < 0 && so > 0) {
    await addPoints(tx, { tenantId: order.tenantId, customerId: order.customerId, orderId: order.id, kind: "earn", points: -so, note: `Order ${order.number} reversed` });
  }
}

/** Spends points on a counter order. Fails (false) if the balance dropped meanwhile. */
export async function spendPoints(tx: Tx, e: { tenantId: string; customerId: string; orderId: string; points: number; by: string }) {
  const [r] = await tx
    .update(s.customers)
    .set({ points: sql`${s.customers.points} - ${e.points}`, updatedAt: new Date() })
    .where(and(eq(s.customers.id, e.customerId), gte(s.customers.points, e.points)));
  if (r.affectedRows === 0) return false;
  await tx.insert(s.loyaltyLedger).values({ tenantId: e.tenantId, customerId: e.customerId, orderId: e.orderId, kind: "redeem", points: -e.points, createdBy: e.by });
  return true;
}

/** Gives back points spent on an order that was cancelled. */
export async function refundSpentPoints(tx: Tx, order: Pick<OrderRow, "id" | "tenantId" | "customerId" | "pointsRedeemed" | "number">) {
  if (!order.customerId || order.pointsRedeemed <= 0) return;
  await addPoints(tx, { tenantId: order.tenantId, customerId: order.customerId, orderId: order.id, kind: "redeem", points: order.pointsRedeemed, note: `Order ${order.number} cancelled` });
}

export async function adjustPoints(tenantId: string, customerId: string, points: number, note: string, by: string) {
  await db().transaction((tx) => addPoints(tx, { tenantId, customerId, orderId: null, kind: "adjust", points, note, by }));
}

export async function customerByPhone(tenantId: string, phone: string) {
  const [c] = await db()
    .select({ id: s.customers.id, name: s.customers.name, points: s.customers.points, orderCount: s.customers.orderCount })
    .from(s.customers)
    .where(and(eq(s.customers.tenantId, tenantId), eq(s.customers.phone, phone)));
  return c ?? null;
}

export async function pointsHistory(customerId: string, limit = 30) {
  return db().select().from(s.loyaltyLedger).where(eq(s.loyaltyLedger.customerId, customerId)).orderBy(sql`${s.loyaltyLedger.createdAt} desc`).limit(limit);
}
