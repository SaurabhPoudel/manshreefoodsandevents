"use server";

import { randomUUID } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { after } from "next/server";
import { refresh, updateTag } from "next/cache";
import { db, schema as s } from "@/db";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { countOrderForCustomer } from "@/lib/customers";
import { REFUND_METHODS } from "@/lib/refunds";
import { publicName } from "@/lib/ratings";
import { sendTelegram, telegramConfigured } from "@/lib/notify";
import { npr } from "@/lib/format";
import { TAGS } from "@/lib/data";

export type RefundState = { ok?: boolean; error?: string; message?: string } | undefined;

/** Records money given back for an order. A full refund also removes the order from the customer's totals and points. */
export async function recordRefund(orderId: string, _: RefundState, form: FormData): Promise<RefundState> {
  const user = await requireAdmin(MANAGERS);
  const amount = Math.round(Number(String(form.get("amount") ?? "").replace(/,/g, "")));
  const method = String(form.get("method") ?? "");
  const reason = String(form.get("reason") ?? "").trim().slice(0, 255);
  const reference = String(form.get("reference") ?? "").trim().slice(0, 64) || null;
  if (!(amount > 0)) return { error: "Enter the amount to refund." };
  if (!(method in REFUND_METHODS)) return { error: "Choose how the money was given back." };
  if (reason.length < 3) return { error: "Give a short reason." };
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.id, orderId), eq(s.orders.tenantId, user.tenantId)));
  if (!order) return { error: "Order not found." };
  const collected = order.paymentStatus === "paid" || (order.paymentMethod === "cod" && order.status === "delivered");
  if (!collected) return { error: "This order hasn't been paid, so there is nothing to refund." };
  const left = order.total - order.refundedAmount;
  if (amount > left) return { error: `You can refund at most ${npr(left)} on this order.` };

  const full = await db().transaction(async (tx) => {
    const [r] = await tx
      .update(s.orders)
      .set({ refundedAmount: sql`${s.orders.refundedAmount} + ${amount}`, updatedAt: new Date() })
      .where(and(eq(s.orders.id, orderId), sql`${s.orders.refundedAmount} + ${amount} <= ${s.orders.total}`));
    if (r.affectedRows === 0) throw new Error("RACE");
    await tx.insert(s.orderRefunds).values({
      id: randomUUID(),
      tenantId: user.tenantId,
      orderId,
      amount,
      method: method as keyof typeof REFUND_METHODS,
      reason,
      reference,
      createdBy: user.name,
    });
    const isFull = order.refundedAmount + amount >= order.total;
    if (isFull && order.status !== "cancelled") await countOrderForCustomer(tx, order, -1);
    return isFull;
  }).catch((e: Error) => (e.message === "RACE" ? null : Promise.reject(e)));
  if (full === null) return { error: "Someone else just recorded a refund. Reload the page and check." };
  if (telegramConfigured()) {
    after(() => sendTelegram(`↩️ Refund of ${npr(amount)} on ${order.number} by ${user.name}: ${reason}`).catch(() => {}));
  }
  refresh();
  return { ok: true, message: full ? "Full refund recorded." : `Refund of ${npr(amount)} recorded.` };
}

/** Turns a customer's rating into a review on the website (first name and initial only). */
export async function publishRating(ratingId: string) {
  const user = await requireAdmin(MANAGERS);
  const [r] = await db()
    .select({ id: s.orderRatings.id, rating: s.orderRatings.rating, comment: s.orderRatings.comment, testimonialId: s.orderRatings.testimonialId, name: s.orders.customerName })
    .from(s.orderRatings)
    .innerJoin(s.orders, eq(s.orders.id, s.orderRatings.orderId))
    .where(and(eq(s.orderRatings.id, ratingId), eq(s.orderRatings.tenantId, user.tenantId)));
  if (!r || r.testimonialId || !r.comment) return;
  const testimonialId = randomUUID();
  await db().insert(s.testimonials).values({ id: testimonialId, tenantId: user.tenantId, name: publicName(r.name), text: r.comment, rating: r.rating, source: "Order rating", active: true });
  await db().update(s.orderRatings).set({ testimonialId }).where(eq(s.orderRatings.id, r.id));
  updateTag(TAGS.content);
  refresh();
}
