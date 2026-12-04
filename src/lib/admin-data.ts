import "server-only";
import { and, asc, desc, eq, gte, inArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const ACTIVE_STATUSES = ["new", "confirmed", "preparing", "ready", "out_for_delivery"] as const;

/** Start of "today" in Nepal time, as a UTC Date. */
export function nepalDayStart(nowMs: number, daysAgo = 0) {
  const nepal = new Date(nowMs + 345 * 60_000);
  return new Date(Date.UTC(nepal.getUTCFullYear(), nepal.getUTCMonth(), nepal.getUTCDate() - daysAgo) - 345 * 60_000);
}

export async function dashboardStats(tenantId: string, nowMs: number) {
  const today = nepalDayStart(nowMs);
  const week = nepalDayStart(nowMs, 6);
  const [t] = await db()
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      revenue: sql<number>`coalesce(sum(case when ${s.orders.status} <> 'cancelled' then ${s.orders.total} else 0 end), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), gte(s.orders.createdAt, today)));
  const [w] = await db()
    .select({
      count: sql<number>`count(*)`.mapWith(Number),
      revenue: sql<number>`coalesce(sum(case when ${s.orders.status} <> 'cancelled' then ${s.orders.total} else 0 end), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), gte(s.orders.createdAt, week)));
  const [active] = await db()
    .select({ count: sql<number>`count(*)`.mapWith(Number) })
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, tenantId), inArray(s.orders.status, [...ACTIVE_STATUSES])));
  const top = await db()
    .select({ name: s.orderItems.name, qty: sql<number>`sum(${s.orderItems.quantity})`.mapWith(Number) })
    .from(s.orderItems)
    .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
    .where(and(eq(s.orders.tenantId, tenantId), gte(s.orders.createdAt, week), sql`${s.orders.status} <> 'cancelled'`))
    .groupBy(s.orderItems.name)
    .orderBy(desc(sql`sum(${s.orderItems.quantity})`))
    .limit(5);
  return { today: t, week: w, active: active.count, top };
}

export async function listOrders(tenantId: string, opts: { statuses?: string[]; limit?: number } = {}) {
  const where = [eq(s.orders.tenantId, tenantId)];
  if (opts.statuses?.length) where.push(inArray(s.orders.status, opts.statuses as (typeof ACTIVE_STATUSES)[number][]));
  const orders = await db()
    .select()
    .from(s.orders)
    .where(and(...where))
    .orderBy(desc(s.orders.createdAt))
    .limit(opts.limit ?? 100);
  const items = orders.length
    ? await db()
        .select()
        .from(s.orderItems)
        .where(
          inArray(
            s.orderItems.orderId,
            orders.map((o) => o.id),
          ),
        )
    : [];
  return orders.map((o) => ({ ...o, items: items.filter((i) => i.orderId === o.id) }));
}

/** What to cook: quantities of each dish for active orders, grouped by delivery date. */
export async function prepSheet(tenantId: string) {
  return db()
    .select({
      day: sql<string>`date_format(date_add(${s.orders.scheduledFor}, interval 345 minute), '%Y-%m-%d')` /* Nepal is UTC+05:45 with no DST; avoids needing MySQL time zone tables */,
      name: s.orderItems.name,
      variant: s.orderItems.variant,
      qty: sql<number>`sum(${s.orderItems.quantity})`.mapWith(Number),
    })
    .from(s.orderItems)
    .innerJoin(s.orders, eq(s.orders.id, s.orderItems.orderId))
    .where(and(eq(s.orders.tenantId, tenantId), inArray(s.orders.status, ["new", "confirmed", "preparing"])))
    .groupBy(sql`1`, s.orderItems.name, s.orderItems.variant)
    .orderBy(asc(sql`1`), asc(s.orderItems.name));
}

export async function adminMenu(tenantId: string) {
  const categories = await db().select().from(s.categories).where(eq(s.categories.tenantId, tenantId)).orderBy(asc(s.categories.sort), asc(s.categories.name));
  const items = await db().select().from(s.menuItems).where(eq(s.menuItems.tenantId, tenantId)).orderBy(asc(s.menuItems.sort), asc(s.menuItems.name));
  return { categories, items };
}

/**
 * Orders the kitchen should act on: active, and either cash on delivery or already paid
 * (an online order waiting for Khalti/eSewa is not food to cook yet). Soonest first.
 */
export async function kitchenOrders(tenantId: string) {
  const all = await listOrders(tenantId, { statuses: [...ACTIVE_STATUSES], limit: 80 });
  return all
    .filter((o) => o.paymentMethod === "cod" || o.paymentStatus === "paid")
    .sort((a, b) => (a.scheduledFor?.getTime() ?? a.createdAt.getTime()) - (b.scheduledFor?.getTime() ?? b.createdAt.getTime()));
}
