import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { getTenantId } from "@/lib/data";

export type EventRow = typeof s.events.$inferSelect;
export type EventPaymentRow = typeof s.eventPayments.$inferSelect;

export async function paymentsFor(eventIds: string[]) {
  if (!eventIds.length) return new Map<string, EventPaymentRow[]>();
  const rows = await db().select().from(s.eventPayments).where(inArray(s.eventPayments.eventId, eventIds)).orderBy(asc(s.eventPayments.paidAt));
  const by = new Map<string, EventPaymentRow[]>();
  for (const r of rows) by.set(r.eventId, [...(by.get(r.eventId) ?? []), r]);
  return by;
}

export const paidTotal = (ps: EventPaymentRow[] | undefined) => (ps ?? []).reduce((a, p) => a + p.amount, 0);

export async function getEvent(tenantId: string, id: string) {
  const [e] = await db()
    .select()
    .from(s.events)
    .where(and(eq(s.events.tenantId, tenantId), eq(s.events.id, id)));
  if (!e) return null;
  const payments = (await paymentsFor([e.id])).get(e.id) ?? [];
  return { event: e, payments };
}

/** The customer's view, by the private link in their quote. */
export async function getEventByToken(token: string) {
  const tenantId = await getTenantId();
  if (!tenantId || typeof token !== "string" || !/^[\w-]{16,64}$/.test(token)) return null;
  const [e] = await db()
    .select()
    .from(s.events)
    .where(and(eq(s.events.tenantId, tenantId), eq(s.events.token, token)));
  if (!e) return null;
  const payments = (await paymentsFor([e.id])).get(e.id) ?? [];
  return { event: e, payments };
}

export async function listEvents(tenantId: string, view: "upcoming" | "requests" | "past" | "all", nowMs = Date.now()) {
  const where = [eq(s.events.tenantId, tenantId)];
  const today = new Date(nowMs - 86_400_000);
  if (view === "upcoming") where.push(gte(s.events.eventDate, today), inArray(s.events.status, ["new", "quoted", "accepted", "confirmed"]));
  if (view === "requests") where.push(inArray(s.events.status, ["new", "quoted"]));
  if (view === "past") where.push(lt(s.events.eventDate, today));
  const rows = await db()
    .select()
    .from(s.events)
    .where(and(...where))
    .orderBy(view === "past" || view === "all" ? desc(s.events.eventDate) : asc(s.events.eventDate))
    .limit(300);
  const pays = await paymentsFor(rows.map((r) => r.id));
  return rows.map((r) => ({ ...r, paid: paidTotal(pays.get(r.id)) }));
}

/** Event money received in a period, for profit and loss. */
export async function eventIncome(tenantId: string, start: Date, end: Date) {
  const [r] = await db()
    .select({ total: sql<number>`coalesce(sum(${s.eventPayments.amount}), 0)`.mapWith(Number), count: sql<number>`count(*)`.mapWith(Number) })
    .from(s.eventPayments)
    .where(and(eq(s.eventPayments.tenantId, tenantId), gte(s.eventPayments.paidAt, start), lt(s.eventPayments.paidAt, end)));
  return r ?? { total: 0, count: 0 };
}

export async function newEventCount(tenantId: string) {
  const [r] = await db()
    .select({ n: sql<number>`count(*)`.mapWith(Number) })
    .from(s.events)
    .where(and(eq(s.events.tenantId, tenantId), eq(s.events.status, "new")));
  return r?.n ?? 0;
}

/** A sent quote past its valid-until date. */
export function quoteExpired(e: Pick<EventRow, "status" | "quoteValidUntil">, nowMs = Date.now()) {
  return e.status === "quoted" && e.quoteValidUntil != null && e.quoteValidUntil.getTime() < nowMs;
}
