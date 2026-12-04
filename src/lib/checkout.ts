import "server-only";
import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { db, schema as s } from "@/db";
import { getMenu, getSettings, getTenantId, getZones } from "@/lib/data";
import { isValidSlot } from "@/lib/slots";
import {
  newToken,
  nextOrderNumber,
  toSummary,
  type OrderRow,
} from "@/lib/orders";
import { notifyStaff } from "@/lib/notify";
import { khaltiConfigured, khaltiInitiate } from "@/lib/payments/khalti";
import { esewaConfigured } from "@/lib/payments/esewa";
import { npr, siteUrl } from "@/lib/format";
import { REGION } from "@/lib/region";
import { countOrderForCustomer, upsertCustomer } from "@/lib/customers";
import { checkCoupon, claimCoupon } from "@/lib/coupons";

class CouponGone extends Error {}

export const checkoutSchema = z
  .object({
    name: z.string().trim().min(2, "Please enter your name").max(80),
    phone: z
      .string()
      .trim()
      .transform((v) =>
        v
          .replace(/[\s-]/g, "")
          .replace(new RegExp(`^\\+?${REGION.phoneCountryCode}`), ""),
      )
      .pipe(
        z.string().regex(new RegExp(REGION.phonePattern), REGION.phoneHint),
      ),
    email: z.union([z.literal(""), z.email("Enter a valid email")]).optional(),
    fulfilment: z.enum(["delivery", "pickup"]),
    zoneId: z.string().optional(),
    address: z.string().trim().max(300).optional(),
    slot: z.string().min(1, "Choose a time"),
    notes: z.string().trim().max(500).optional(),
    paymentMethod: z.enum(["cod", "khalti", "esewa"]),
    marketingOptIn: z.boolean().optional().default(false),
    couponCode: z.string().trim().max(32).optional(),
    lines: z
      .array(
        z.object({
          id: z.string(),
          variant: z.string().nullable(),
          qty: z.number().int().min(1).max(99),
        }),
      )
      .min(1, "Your order is empty")
      .max(40),
  })
  .superRefine((v, ctx) => {
    if (v.fulfilment === "delivery") {
      if (!v.zoneId)
        ctx.addIssue({
          code: "custom",
          path: ["zoneId"],
          message: "Choose your delivery area",
        });
      if (!v.address || v.address.length < 5)
        ctx.addIssue({
          code: "custom",
          path: ["address"],
          message: "Enter your delivery address",
        });
    }
  });

export type CheckoutInput = z.input<typeof checkoutSchema>;
export type CheckoutResult =
  | { ok: true; redirect: string; external?: boolean }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function paymentAvailability() {
  const { ordering } = await getSettings();
  return {
    cod: ordering.codEnabled,
    khalti: ordering.khaltiEnabled && khaltiConfigured(),
    esewa: ordering.esewaEnabled && esewaConfigured(),
  };
}

export async function placeOrder(
  raw: CheckoutInput,
  nowMs: number,
): Promise<CheckoutResult> {
  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues)
      fieldErrors[String(issue.path[0] ?? "form")] ??= issue.message;
    return {
      ok: false,
      error: "Please check the highlighted fields.",
      fieldErrors,
    };
  }
  const input = parsed.data;
  const tenantId = await getTenantId();
  if (!tenantId)
    return {
      ok: false,
      error:
        "Online ordering is not switched on yet. Please call or WhatsApp us to order.",
    };

  const [settings, menu, zones, pay] = await Promise.all([
    getSettings(),
    getMenu(),
    getZones(),
    paymentAvailability(),
  ]);
  const { ordering } = settings;
  if (!ordering.acceptingOrders)
    return {
      ok: false,
      error: "We are not taking online orders right now. Please call us.",
    };
  if (!pay[input.paymentMethod])
    return {
      ok: false,
      error: "That payment method is not available. Please choose another.",
    };
  if (input.fulfilment === "pickup" && !ordering.pickupEnabled)
    return { ok: false, error: "Pickup is not available right now." };
  if (!isValidSlot(ordering, input.slot, nowMs)) {
    return {
      ok: false,
      error: "That time is no longer available.",
      fieldErrors: { slot: "Please choose another time" },
    };
  }

  // Prices always come from the menu, never from the browser.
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
    if (!dish || !dish.isAvailable)
      return {
        ok: false,
        error: `${dish?.name ?? "An item"} is no longer available. Please update your order.`,
      };
    let unitPrice = dish.price;
    if (l.variant) {
      const v = dish.variants.find((x) => x.name === l.variant);
      if (!v)
        return {
          ok: false,
          error: `Please re-add ${dish.name} to your order.`,
        };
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

  let deliveryFee = 0;
  let zoneName: string | null = null;
  if (input.fulfilment === "delivery") {
    const zone = zones.find((z) => z.id === input.zoneId);
    if (!zone)
      return {
        ok: false,
        error: "Choose your delivery area.",
        fieldErrors: { zoneId: "Choose your delivery area" },
      };
    if (subtotal < zone.minOrder)
      return {
        ok: false,
        error: `The minimum order for ${zone.name} is ${npr(zone.minOrder)}.`,
      };
    deliveryFee = zone.fee;
    zoneName = zone.name;
  }
  if (subtotal < ordering.minOrder)
    return {
      ok: false,
      error: `The minimum order is ${npr(ordering.minOrder)}.`,
    };

  let discount = 0;
  let coupon: { id: string; code: string } | null = null;
  if (input.couponCode) {
    const check = await checkCoupon(tenantId, input.couponCode, {
      subtotal,
      deliveryFee,
      channel: "online",
      fulfilment: input.fulfilment,
      phone: input.phone,
      nowMs,
    });
    if (!check.ok)
      return {
        ok: false,
        error: check.error,
        fieldErrors: { couponCode: check.error },
      };
    discount = check.discount;
    coupon = { id: check.coupon.id, code: check.code };
  }
  const total = subtotal + deliveryFee - discount;
  if (total <= 0 && input.paymentMethod !== "cod")
    return {
      ok: false,
      error: "Nothing to pay online. Please choose cash on delivery.",
    };

  const number = await nextOrderNumber(tenantId);
  const trackingToken = newToken();
  let order: OrderRow;
  try {
    order = await db().transaction(async (tx) => {
      const orderId = randomUUID();
      if (coupon && !(await claimCoupon(tx, coupon.id))) throw new CouponGone();
      const customerId = await upsertCustomer(tx, tenantId, {
        phone: input.phone,
        name: input.name,
        email: input.email || null,
        address:
          input.fulfilment === "delivery" ? (input.address ?? null) : null,
        marketingOptIn: input.marketingOptIn,
      });
      await tx.insert(s.orders).values({
        id: orderId,
        tenantId,
        number,
        trackingToken,
        customerName: input.name,
        phone: input.phone,
        email: input.email || null,
        fulfilment: input.fulfilment,
        address: input.fulfilment === "delivery" ? input.address : null,
        zoneId: input.fulfilment === "delivery" ? input.zoneId : null,
        zoneName,
        scheduledFor: new Date(input.slot),
        notes: input.notes || null,
        subtotal,
        deliveryFee,
        discount,
        couponCode: coupon?.code ?? null,
        total,
        paymentMethod: input.paymentMethod,
        customerId,
      });
      const [o] = await tx
        .select()
        .from(s.orders)
        .where(eq(s.orders.id, orderId));
      await tx
        .insert(s.orderItems)
        .values(lines.map((l) => ({ ...l, orderId: o.id })));
      // Cash orders count straight away; online orders count once payment succeeds (see markPaid).
      if (input.paymentMethod === "cod") await countOrderForCustomer(tx, o, 1);
      return o;
    });
  } catch (err) {
    if (err instanceof CouponGone)
      return {
        ok: false,
        error: "That code was just used up. Please remove it to continue.",
        fieldErrors: { couponCode: "Fully used" },
      };
    throw err;
  }

  if (input.paymentMethod === "cod") {
    after(() =>
      notifyStaff(
        "new",
        toSummary(
          order,
          lines.map((l) => ({ ...l, id: "", orderId: order.id })),
        ),
      ),
    );
  }
  return startPayment(order);
}

/** Sends the customer to the right next step for an order's payment method. */
export async function startPayment(order: OrderRow): Promise<CheckoutResult> {
  const orderPage = `/order/${order.trackingToken}`;
  if (order.paymentMethod === "cod" || order.paymentStatus === "paid")
    return { ok: true, redirect: `${orderPage}?placed=1` };

  if (order.paymentMethod === "khalti") {
    try {
      const { pidx, paymentUrl } = await khaltiInitiate({
        amountRupees: order.total,
        orderId: order.id,
        orderName: `${(await getSettings()).brand.shortName} order ${order.number}`,
        returnUrl: siteUrl("/api/payments/khalti/return"),
        websiteUrl: siteUrl("/"),
        customer: {
          name: order.customerName,
          phone: order.phone,
          email: order.email,
        },
      });
      await db()
        .update(s.orders)
        .set({
          paymentRef: pidx,
          paymentStatus: "pending",
          updatedAt: new Date(),
        })
        .where(eq(s.orders.id, order.id));
      return { ok: true, redirect: paymentUrl, external: true };
    } catch (err) {
      console.error(err);
      return { ok: true, redirect: `${orderPage}?payment=error` };
    }
  }

  // eSewa: a fresh transaction id per attempt, then a page that posts the signed form.
  const transactionUuid = `${order.number}-${randomBytes(3).toString("hex")}`;
  await db()
    .update(s.orders)
    .set({
      paymentRef: transactionUuid,
      paymentStatus: "pending",
      updatedAt: new Date(),
    })
    .where(eq(s.orders.id, order.id));
  return { ok: true, redirect: `/pay/esewa/${order.trackingToken}` };
}
