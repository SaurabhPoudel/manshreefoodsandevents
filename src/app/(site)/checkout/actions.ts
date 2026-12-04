"use server";

import { eq } from "drizzle-orm";
import { after } from "next/server";
import { db, schema as s } from "@/db";
import { placeOrder, startPayment, type CheckoutInput, type CheckoutResult } from "@/lib/checkout";
import { getOrderByToken, toSummary } from "@/lib/orders";
import { notifyStaff } from "@/lib/notify";
import { countOrderForCustomer } from "@/lib/customers";
import { paymentAvailability } from "@/lib/checkout";
import { clientIp, hit } from "@/lib/security/rate-limit";
import { checkCoupon } from "@/lib/coupons";
import { couponLabel } from "@/lib/coupon-math";
import { getMenu, getTenantId, getZones } from "@/lib/data";
import { npr } from "@/lib/format";
import { REGION } from "@/lib/region";
import { RATING_TAGS } from "@/lib/ratings";
import { sendTelegram, telegramConfigured } from "@/lib/notify";
import { siteUrl } from "@/lib/format";
import { refresh } from "next/cache";

const BUSY = "Too many attempts from your connection. Please wait a few minutes, or call us to order.";

export async function submitOrder(input: CheckoutInput): Promise<CheckoutResult> {
  // Stops bots flooding the kitchen with fake orders: 12 checkout attempts per connection per 10 minutes, 30 per hour.
  const ip = await clientIp();
  if (!hit(`order:${ip}`, 12, 10 * 60_000).ok || !hit(`order-h:${ip}`, 30, 60 * 60_000).ok) return { ok: false, error: BUSY };
  const phone = typeof input?.phone === "string" ? input.phone.replace(/\D/g, "").slice(-10) : "";
  if (phone && !hit(`order-phone:${phone}`, 10, 60 * 60_000).ok) return { ok: false, error: BUSY };
  try {
    return await placeOrder(input, Date.now());
  } catch (err) {
    console.error("[checkout]", err);
    return { ok: false, error: "Something went wrong while placing your order. Please try again or call us." };
  }
}

/** Retry payment, or switch an unpaid order to another method (including cash on delivery). */
export async function retryPayment(token: string, method: "cod" | "khalti" | "esewa"): Promise<CheckoutResult> {
  if (typeof token !== "string" || !/^[\w-]{16,64}$/.test(token)) return { ok: false, error: "Order not found." };
  if (method !== "cod" && method !== "khalti" && method !== "esewa") return { ok: false, error: "That payment method is not available." };
  if (!hit(`retry:${await clientIp()}`, 15, 10 * 60_000).ok) return { ok: false, error: BUSY };
  const found = await getOrderByToken(token);
  if (!found) return { ok: false, error: "Order not found." };
  const { order, items } = found;
  if (order.paymentStatus === "paid") return { ok: true, redirect: `/order/${token}` };
  if (order.status === "cancelled") return { ok: false, error: "This order was cancelled." };
  if (order.source === "pos") return { ok: false, error: "Please pay for this order at the counter." };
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

export type CouponPreview = { ok: true; code: string; discount: number; label: string } | { ok: false; error: string };

/** Checks a promo code against the cart before the order is placed, so the customer sees the new total. */
export async function previewCoupon(input: {
  code: string;
  lines: { id: string; variant: string | null; qty: number }[];
  fulfilment: "delivery" | "pickup";
  zoneId?: string;
  phone?: string;
}): Promise<CouponPreview> {
  if (!hit(`coupon:${await clientIp()}`, 20, 10 * 60_000).ok) return { ok: false, error: BUSY };
  const tenantId = await getTenantId();
  if (!tenantId || typeof input?.code !== "string" || !Array.isArray(input.lines)) return { ok: false, error: "That code isn't valid." };
  const [menu, zones] = await Promise.all([getMenu(), getZones()]);
  let subtotal = 0;
  for (const l of input.lines.slice(0, 40)) {
    const dish = menu.items.find((d) => d.id === l.id);
    if (!dish) continue;
    const price = l.variant ? (dish.variants.find((v) => v.name === l.variant)?.price ?? dish.price) : dish.price;
    subtotal += price * Math.min(99, Math.max(1, Math.floor(Number(l.qty) || 1)));
  }
  const zone = input.fulfilment === "delivery" ? zones.find((z) => z.id === input.zoneId) : undefined;
  const deliveryFee = zone?.fee ?? 0;
  const phone = typeof input.phone === "string" ? input.phone.replace(/\D/g, "").replace(new RegExp(`^${REGION.phoneCountryCode}`), "") : "";
  const res = await checkCoupon(tenantId, input.code.slice(0, 32), {
    subtotal,
    deliveryFee,
    channel: "online",
    fulfilment: input.fulfilment,
    phone: new RegExp(REGION.phonePattern).test(phone) ? phone : null,
    nowMs: Date.now(),
  });
  if (!res.ok) return res;
  return { ok: true, code: res.code, discount: res.discount, label: couponLabel(res.coupon, npr) };
}

/** The customer rates a delivered order from their order page. One rating per order. */
export async function rateOrder(token: string, input: { rating: number; tags?: string[]; comment?: string }): Promise<{ ok: boolean; error?: string }> {
  if (!hit(`rate:${await clientIp()}`, 10, 10 * 60_000).ok) return { ok: false, error: BUSY };
  const rating = Math.round(Number(input?.rating));
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: "Tap the stars to rate." };
  const found = await getOrderByToken(token);
  if (!found) return { ok: false, error: "Order not found." };
  const { order } = found;
  if (order.status !== "delivered") return { ok: false, error: "You can rate your order once it has arrived." };
  const allowed = new Set([...RATING_TAGS.good, ...RATING_TAGS.bad]);
  const tags = (Array.isArray(input.tags) ? input.tags : []).filter((t) => allowed.has(t)).slice(0, 10);
  const comment = typeof input.comment === "string" ? input.comment.trim().slice(0, 1000) : "";
  try {
    await db().insert(s.orderRatings).values({ tenantId: order.tenantId, orderId: order.id, rating, tags: tags.length ? tags : null, comment: comment || null });
  } catch {
    return { ok: false, error: "You've already rated this order. Thank you!" };
  }
  // Unhappy customers get a quick follow-up from the owner.
  if (rating <= 3 && telegramConfigured()) {
    after(() =>
      sendTelegram(
        `⚠️ ${rating}★ rating on ${order.number} from ${order.customerName} (${order.phone})${tags.length ? `\n${tags.join(", ")}` : ""}${comment ? `\n"${comment}"` : ""}\n${siteUrl(`/admin/orders/${order.id}`)}`,
      ).catch(() => {}),
    );
  }
  refresh();
  return { ok: true };
}
