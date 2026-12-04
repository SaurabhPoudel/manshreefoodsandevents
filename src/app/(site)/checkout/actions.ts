"use server";

import { eq } from "drizzle-orm";
import { after } from "next/server";
import { db, schema as s } from "@/db";
import { placeOrder, startPayment, type CheckoutInput, type CheckoutResult } from "@/lib/checkout";
import { getOrderByToken, toSummary } from "@/lib/orders";
import { notifyStaff } from "@/lib/notify";
import { countOrderForCustomer } from "@/lib/customers";
import { paymentAvailability } from "@/lib/checkout";

export async function submitOrder(input: CheckoutInput): Promise<CheckoutResult> {
  try {
    return await placeOrder(input, Date.now());
  } catch (err) {
    console.error("[checkout]", err);
    return { ok: false, error: "Something went wrong while placing your order. Please try again or call us." };
  }
}

/** Retry payment, or switch an unpaid order to another method (including cash on delivery). */
export async function retryPayment(token: string, method: "cod" | "khalti" | "esewa"): Promise<CheckoutResult> {
  const found = await getOrderByToken(token);
  if (!found) return { ok: false, error: "Order not found." };
  const { order, items } = found;
  if (order.paymentStatus === "paid") return { ok: true, redirect: `/order/${token}` };
  if (order.status === "cancelled") return { ok: false, error: "This order was cancelled." };
  const pay = await paymentAvailability();
  if (!pay[method]) return { ok: false, error: "That payment method is not available." };
  await db()
    .update(s.orders)
    .set({ paymentMethod: method, paymentStatus: "pending", updatedAt: new Date() })
    .where(eq(s.orders.id, order.id));
  const [updated] = await db().select().from(s.orders).where(eq(s.orders.id, order.id));
  // Cash orders are counted on the customer straight away, online ones only once paid.
  if (order.paymentMethod !== "cod" && method === "cod") await countOrderForCustomer(db(), updated, 1);
  if (order.paymentMethod === "cod" && method !== "cod") await countOrderForCustomer(db(), updated, -1);
  if (method === "cod") after(() => notifyStaff("new", toSummary(updated, items)));
  return startPayment(updated);
}
