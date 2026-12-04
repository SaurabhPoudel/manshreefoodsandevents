import "server-only";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema as s } from "@/db";

export const RATING_TAGS = { good: ["Tasty", "Hot and fresh", "Good portions", "On time", "Friendly"], bad: ["Late", "Cold", "Missing item", "Too spicy", "Small portions"] };

export async function ratingForOrder(orderId: string) {
  const [r] = await db().select().from(s.orderRatings).where(eq(s.orderRatings.orderId, orderId));
  return r ?? null;
}

export async function recentRatings(tenantId: string, limit = 40) {
  return db()
    .select({
      id: s.orderRatings.id,
      rating: s.orderRatings.rating,
      tags: s.orderRatings.tags,
      comment: s.orderRatings.comment,
      testimonialId: s.orderRatings.testimonialId,
      createdAt: s.orderRatings.createdAt,
      orderId: s.orders.id,
      number: s.orders.number,
      customerName: s.orders.customerName,
    })
    .from(s.orderRatings)
    .innerJoin(s.orders, eq(s.orders.id, s.orderRatings.orderId))
    .where(eq(s.orderRatings.tenantId, tenantId))
    .orderBy(desc(s.orderRatings.createdAt))
    .limit(limit);
}

export async function ratingSummary(tenantId: string, sinceMs: number) {
  const [r] = await db()
    .select({ count: sql<number>`count(*)`.mapWith(Number), avg: sql<number>`coalesce(avg(${s.orderRatings.rating}), 0)`.mapWith(Number) })
    .from(s.orderRatings)
    .where(and(eq(s.orderRatings.tenantId, tenantId), gte(s.orderRatings.createdAt, new Date(sinceMs))));
  return { count: r?.count ?? 0, avg: Math.round((r?.avg ?? 0) * 10) / 10 };
}

/** "Sita S." from "Sita Shrestha", for public reviews. */
export function publicName(full: string) {
  const parts = full.trim().split(/\s+/);
  return parts.length > 1 ? `${parts[0]} ${parts[parts.length - 1][0]}.` : parts[0] || "Customer";
}

/** Start of the last-30-days window for the ratings summary. */
export const ratingWindowStart = (nowMs = Date.now()) => nowMs - 30 * 86_400_000;
