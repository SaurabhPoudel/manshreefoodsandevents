import "server-only";
import { REGION } from "@/lib/region";
import { and, asc, desc, eq, gte, inArray, like as sqlLike, lt, ne, or, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const ACTIVE_STATUSES = ["new", "confirmed", "preparing", "ready", "out_for_delivery"] as const;

/** Start of "today" in Nepal time, as a UTC Date. */
export function nepalDayStart(nowMs: number, daysAgo = 0) {
  const off = REGION.utcOffsetMinutes;
  const local = new Date(nowMs + off * 60_000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate() - daysAgo) - off * 60_000);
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

export async function listOrders(tenantId: string, opts: { statuses?: string[]; limit?: number; openCounterBills?: boolean } = {}) {
  const where = [eq(s.orders.tenantId, tenantId)];
  if (opts.statuses?.length) where.push(inArray(s.orders.status, opts.statuses as (typeof ACTIVE_STATUSES)[number][]));
  if (opts.openCounterBills) {
    where.push(eq(s.orders.source, "pos"), ne(s.orders.paymentStatus, "paid"), ne(s.orders.status, "cancelled"));
  }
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
      day: sql<string>`date_format(date_add(${s.orders.scheduledFor}, interval ${sql.raw(String(REGION.utcOffsetMinutes))} minute), '%Y-%m-%d')` /* fixed local offset; avoids needing MySQL time zone tables */,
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
    // Counter orders go to the kitchen straight away, even when the table pays at the end.
    .filter((o) => o.source === "pos" || o.paymentMethod === "cod" || o.paymentStatus === "paid")
    .sort((a, b) => (a.scheduledFor?.getTime() ?? a.createdAt.getTime()) - (b.scheduledFor?.getTime() ?? b.createdAt.getTime()));
}

/** Cancellations over the last `days` days: how many, share of all orders, top reasons and the latest few. */
export async function cancellationStats(tenantId: string, nowMs: number, days = 30) {
  const since = nepalDayStart(nowMs, days - 1);
  const scope = and(eq(s.orders.tenantId, tenantId), gte(s.orders.createdAt, since));
  const [totals] = await db()
    .select({
      all: sql<number>`count(*)`.mapWith(Number),
      cancelled: sql<number>`sum(case when ${s.orders.status} = 'cancelled' then 1 else 0 end)`.mapWith(Number),
      lost: sql<number>`coalesce(sum(case when ${s.orders.status} = 'cancelled' then ${s.orders.total} else 0 end), 0)`.mapWith(Number),
    })
    .from(s.orders)
    .where(scope);
  const reasons = await db()
    .select({ reason: s.orders.cancelReason, count: sql<number>`count(*)`.mapWith(Number) })
    .from(s.orders)
    .where(and(scope, eq(s.orders.status, "cancelled")))
    .groupBy(s.orders.cancelReason)
    .orderBy(desc(sql`count(*)`))
    .limit(6);
  const recent = await db()
    .select({
      id: s.orders.id,
      number: s.orders.number,
      customerName: s.orders.customerName,
      total: s.orders.total,
      cancelReason: s.orders.cancelReason,
      cancelledBy: s.orders.cancelledBy,
      cancelledAt: s.orders.cancelledAt,
    })
    .from(s.orders)
    .where(and(scope, eq(s.orders.status, "cancelled")))
    .orderBy(desc(s.orders.cancelledAt))
    .limit(5);
  const all = totals?.all ?? 0;
  const cancelled = totals?.cancelled ?? 0;
  return { days, all, cancelled, lost: totals?.lost ?? 0, rate: all ? cancelled / all : 0, reasons, recent };
}

export const CUSTOMER_SEGMENTS = {
  all: "Everyone",
  subscribed: "Subscribed to offers",
  regulars: "Regulars (3+ orders)",
  lapsed: "Not ordered in 30+ days",
  first: "Ordered once",
} as const;
export type CustomerSegment = keyof typeof CUSTOMER_SEGMENTS;

export async function listCustomers(tenantId: string, opts: { segment?: string; q?: string; limit?: number } = {}) {
  const where = [eq(s.customers.tenantId, tenantId)];
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);
  switch (opts.segment) {
    case "subscribed":
      where.push(eq(s.customers.marketingOptIn, true));
      break;
    case "regulars":
      where.push(gte(s.customers.orderCount, 3));
      break;
    case "lapsed":
      where.push(lt(s.customers.lastOrderAt, monthAgo));
      break;
    case "first":
      where.push(eq(s.customers.orderCount, 1));
      break;
  }
  const q = opts.q?.trim();
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
    where.push(or(sqlLike(s.customers.name, like), sqlLike(s.customers.phone, like), sqlLike(s.customers.email, like))!);
  }
  return db()
    .select()
    .from(s.customers)
    .where(and(...where))
    .orderBy(desc(s.customers.lastOrderAt))
    .limit(opts.limit ?? 500);
}

export async function customerStats(tenantId: string) {
  const monthAgo = new Date(Date.now() - 30 * 86_400_000);
  const [row] = await db()
    .select({
      total: sql<number>`count(*)`.mapWith(Number),
      subscribed: sql<number>`sum(${s.customers.marketingOptIn})`.mapWith(Number),
      repeat: sql<number>`sum(${s.customers.orderCount} >= 2)`.mapWith(Number),
      lapsed: sql<number>`sum(${s.customers.lastOrderAt} < ${monthAgo})`.mapWith(Number),
    })
    .from(s.customers)
    .where(eq(s.customers.tenantId, tenantId));
  return { total: row?.total ?? 0, subscribed: row?.subscribed ?? 0, repeat: row?.repeat ?? 0, lapsed: row?.lapsed ?? 0 };
}
