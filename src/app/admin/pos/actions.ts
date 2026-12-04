"use server";

import { randomUUID } from "node:crypto";
import { and, eq, ne } from "drizzle-orm";
import { after } from "next/server";
import { refresh } from "next/cache";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { COUNTER, requireAdmin } from "@/lib/auth";
import { getMenu, getSettings } from "@/lib/data";
import { assignBillNumber, newToken, nextOrderNumber, toSummary } from "@/lib/orders";
import { countOrderForCustomer, upsertCustomer } from "@/lib/customers";
import { notifyStaff } from "@/lib/notify";
import { REGION } from "@/lib/region";
import { npr } from "@/lib/format";
import { checkCoupon, claimCoupon } from "@/lib/coupons";
import { couponLabel } from "@/lib/coupon-math";
import { customerByPhone, spendPoints } from "@/lib/loyalty";
import { redeemable } from "@/lib/loyalty-math";

const paymentSchema = z.object({
  method: z.enum(["cash", "qr"]),
  /** Cash handed over; must cover the total. */
  tendered: z.number().int().min(0).max(10_000_000).optional(),
});

const counterSchema = z.object({
  fulfilment: z.enum(["pickup", "dine_in"]),
  table: z.string().trim().max(32).optional(),
  name: z.string().trim().max(80).optional(),
  phone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v ?? "").replace(/[\s-]/g, "").replace(new RegExp(`^\\+?${REGION.phoneCountryCode}`), "")),
  notes: z.string().trim().max(500).optional(),
  discount: z.number().int().min(0).max(10_000_000).default(0),
  couponCode: z.string().trim().max(32).optional(),
  /** Loyalty points the customer spends on this bill (needs their phone number). */
  redeemPoints: z.number().int().min(0).max(10_000_000).default(0),
  lines: z
    .array(
      z.object({
        id: z.string().max(64),
        variant: z.string().max(120).nullable(),
        qty: z.number().int().min(1).max(999),
      }),
    )
    .min(1, "Add at least one item")
    .max(60),
  /** Leave out to send a dine-in order to the kitchen and take payment later. */
  payment: paymentSchema.optional(),
});

export type CounterInput = z.input<typeof counterSchema>;
export type CounterResult =
  | {
      ok: true;
      orderId: string;
      token: string;
      number: string;
      billNumber: string | null;
      total: number;
      change: number;
      paid: boolean;
    }
  | { ok: false; error: string };

function checkPayment(total: number, p: z.infer<typeof paymentSchema>): string | null {
  if (p.method === "cash" && p.tendered !== undefined && p.tendered < total) {
    return `Cash given (${npr(p.tendered)}) is less than the total (${npr(total)}).`;
  }
  return null;
}

/** Places a walk-in or phone order from the counter. Prices always come from the menu. */
export async function placeCounterOrder(raw: CounterInput): Promise<CounterResult> {
  const user = await requireAdmin(COUNTER);
  const parsed = counterSchema.safeParse(raw);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Please check the order.",
    };
  const input = parsed.data;
  if (input.phone && !new RegExp(REGION.phonePattern).test(input.phone)) return { ok: false, error: REGION.phoneHint };
  const [settings, menu] = await Promise.all([getSettings(), getMenu()]);
  if (!settings.pos.enabled) return { ok: false, error: "The counter is switched off in settings." };
  if (input.fulfilment === "dine_in" && !settings.pos.dineInEnabled) return { ok: false, error: "Dine-in is switched off in settings." };
  if (!input.payment && input.fulfilment !== "dine_in") return { ok: false, error: "Takeaway orders are paid when ordering." };

  const lines: {
    menuItemId: string;
    name: string;
    variant: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[] = [];
  for (const l of input.lines) {
    const dish = menu.items.find((d) => d.id === l.id);
    if (!dish)
      return {
        ok: false,
        error: "An item is no longer on the menu. Please remove it.",
      };
    let unitPrice = dish.price;
    if (l.variant) {
      const v = dish.variants.find((x) => x.name === l.variant);
      if (!v) return { ok: false, error: `Please pick ${dish.name} again.` };
      unitPrice = v.price;
    }
    lines.push({
      menuItemId: dish.id,
      name: dish.name,
      variant: l.variant,
      unitPrice,
      quantity: l.qty,
      lineTotal: unitPrice * l.qty,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);
  let couponDiscount = 0;
  let coupon: { id: string; code: string } | null = null;
  if (input.couponCode) {
    const check = await checkCoupon(user.tenantId, input.couponCode, {
      subtotal,
      deliveryFee: 0,
      channel: "counter",
      fulfilment: input.fulfilment,
      phone: input.phone || null,
      nowMs: Date.now(),
    });
    if (!check.ok)
      return {
        ok: false,
        error: `Code ${input.couponCode.toUpperCase()}: ${check.error}`,
      };
    couponDiscount = check.discount;
    coupon = { id: check.coupon.id, code: check.code };
  }
  let discount = input.discount + couponDiscount;
  if (discount > subtotal) return { ok: false, error: "The discount is bigger than the bill." };
  let member: { id: string } | null = null;
  if (input.redeemPoints > 0) {
    if (!input.phone) return { ok: false, error: "Add the customer's mobile number to use their points." };
    const found = await customerByPhone(user.tenantId, input.phone);
    const allowed = redeemable(settings.loyalty, found?.points ?? 0, subtotal - discount);
    if (!found || input.redeemPoints > allowed.points) return { ok: false, error: "The customer doesn't have enough points for that. Check the points again." };
    member = found;
    discount += Math.floor(input.redeemPoints * settings.loyalty.pointValue);
  }
  const total = subtotal - discount;
  if (input.payment) {
    const problem = checkPayment(total, input.payment);
    if (problem) return { ok: false, error: problem };
  }

  const tenantId = user.tenantId;
  const number = await nextOrderNumber(tenantId);
  const token = newToken();
  const orderId = randomUUID();
  const paidNow = Boolean(input.payment);
  const order = await db()
    .transaction(async (tx) => {
      if (coupon && !(await claimCoupon(tx, coupon.id))) throw new Error("COUPON_GONE");
      const customerId = input.phone
        ? await upsertCustomer(tx, tenantId, {
            phone: input.phone,
            name: input.name || "Counter customer",
            email: null,
            address: null,
            marketingOptIn: false,
          })
        : null;
      if (member && customerId && !(await spendPoints(tx, { tenantId, customerId, orderId, points: input.redeemPoints, by: user.name }))) {
        throw new Error("POINTS_GONE");
      }
      await tx.insert(s.orders).values({
        id: orderId,
        tenantId,
        number,
        trackingToken: token,
        source: "pos",
        customerName: input.name || (input.fulfilment === "dine_in" ? "Dine-in guest" : "Walk-in customer"),
        phone: input.phone,
        fulfilment: input.fulfilment,
        tableLabel: input.fulfilment === "dine_in" ? input.table || null : null,
        notes: input.notes || null,
        subtotal,
        discount,
        couponCode: coupon?.code ?? null,
        pointsRedeemed: member ? input.redeemPoints : 0,
        total,
        paymentMethod: input.payment?.method ?? "cash",
        paymentStatus: paidNow ? "paid" : "pending",
        amountTendered: input.payment?.method === "cash" ? (input.payment.tendered ?? total) : null,
        paidAt: paidNow ? new Date() : null,
        takenBy: user.name,
        customerId,
      });
      await tx.insert(s.orderItems).values(lines.map((l) => ({ ...l, orderId })));
      const [o] = await tx.select().from(s.orders).where(eq(s.orders.id, orderId));
      if (paidNow) await countOrderForCustomer(tx, o, 1);
      return o;
    })
    .catch((e: Error) => {
      if (e.message === "COUPON_GONE" || e.message === "POINTS_GONE") return null;
      throw e;
    });
  if (!order)
    return {
      ok: false,
      error: "A promo code or the customer's points were used up a moment ago. Check them and try again.",
    };
  const billNumber = paidNow ? await assignBillNumber(tenantId, orderId) : null;
  after(() =>
    notifyStaff(
      "new",
      toSummary(
        order,
        lines.map((l) => ({ ...l, id: "", orderId })),
      ),
    ),
  );
  refresh();
  const change = input.payment?.method === "cash" && input.payment.tendered ? input.payment.tendered - total : 0;
  return {
    ok: true,
    orderId,
    token,
    number,
    billNumber,
    total,
    change,
    paid: paidNow,
  };
}

/** Takes payment for an open counter bill (dine-in tables pay at the end). */
export async function payCounterBill(orderId: string, payment: z.input<typeof paymentSchema>): Promise<CounterResult> {
  const user = await requireAdmin(COUNTER);
  const p = paymentSchema.safeParse(payment);
  if (!p.success || typeof orderId !== "string") return { ok: false, error: "Choose how the customer paid." };
  const [order] = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, user.tenantId), eq(s.orders.id, orderId)));
  if (!order) return { ok: false, error: "Bill not found." };
  if (order.status === "cancelled") return { ok: false, error: "This order was cancelled." };
  if (order.paymentStatus === "paid") return { ok: false, error: "This bill is already paid." };
  const problem = checkPayment(order.total, p.data);
  if (problem) return { ok: false, error: problem };
  const [result] = await db()
    .update(s.orders)
    .set({
      paymentMethod: p.data.method,
      paymentStatus: "paid",
      amountTendered: p.data.method === "cash" ? (p.data.tendered ?? order.total) : null,
      paidAt: new Date(),
      takenBy: order.takenBy ?? user.name,
      updatedAt: new Date(),
    })
    .where(and(eq(s.orders.id, orderId), ne(s.orders.paymentStatus, "paid")));
  if (result.affectedRows === 0) return { ok: false, error: "This bill is already paid." };
  await countOrderForCustomer(db(), order, 1);
  const billNumber = await assignBillNumber(user.tenantId, orderId);
  refresh();
  const change = p.data.method === "cash" && p.data.tendered ? p.data.tendered - order.total : 0;
  return {
    ok: true,
    orderId,
    token: order.trackingToken,
    number: order.number,
    billNumber,
    total: order.total,
    change,
    paid: true,
  };
}

/** Checks a promo code at the counter and returns what it takes off. */
export async function previewCounterCoupon(code: string, lines: { id: string; variant: string | null; qty: number }[], phone: string) {
  const user = await requireAdmin(COUNTER);
  const menu = await getMenu();
  let subtotal = 0;
  for (const l of (Array.isArray(lines) ? lines : []).slice(0, 60)) {
    const dish = menu.items.find((d) => d.id === l.id);
    if (!dish) continue;
    const price = l.variant ? (dish.variants.find((v) => v.name === l.variant)?.price ?? dish.price) : dish.price;
    subtotal += price * Math.min(999, Math.max(1, Math.floor(Number(l.qty) || 1)));
  }
  const p = String(phone ?? "")
    .replace(/\D/g, "")
    .replace(new RegExp(`^${REGION.phoneCountryCode}`), "");
  const res = await checkCoupon(user.tenantId, String(code ?? "").slice(0, 32), {
    subtotal,
    deliveryFee: 0,
    channel: "counter",
    phone: new RegExp(REGION.phonePattern).test(p) ? p : null,
    nowMs: Date.now(),
  });
  if (!res.ok) return { ok: false as const, error: res.error };
  return {
    ok: true as const,
    code: res.code,
    discount: res.discount,
    label: couponLabel(res.coupon, npr),
  };
}

/** The customer's name and points balance at the counter, by mobile number. */
export async function lookupLoyalty(phone: string) {
  const user = await requireAdmin(COUNTER);
  const p = String(phone ?? "")
    .replace(/\D/g, "")
    .replace(new RegExp(`^${REGION.phoneCountryCode}`), "");
  if (!new RegExp(REGION.phonePattern).test(p)) return null;
  const c = await customerByPhone(user.tenantId, p);
  return c ? { name: c.name, points: c.points, orders: c.orderCount } : { name: "", points: 0, orders: 0 };
}
