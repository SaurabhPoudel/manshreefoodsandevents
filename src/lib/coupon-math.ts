/** Coupon rules that need no database, shared by checkout, the counter and tests. */

export type CouponRule = {
  code: string;
  kind: "percent" | "flat" | "free_delivery";
  value: number;
  minOrder: number;
  maxDiscount: number | null;
  startsAt: Date | null;
  endsAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  channel: "all" | "online" | "counter";
  active: boolean;
};

export const normalizeCode = (code: string) => code.trim().toUpperCase().replace(/\s+/g, "");
export const CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/;

/** The discount a coupon gives, in whole currency units, never more than the order is worth. */
export function couponDiscount(c: Pick<CouponRule, "kind" | "value" | "maxDiscount">, subtotal: number, deliveryFee: number): number {
  let d = 0;
  if (c.kind === "percent") d = Math.floor((subtotal * Math.min(100, Math.max(0, c.value))) / 100);
  else if (c.kind === "flat") d = c.value;
  else d = deliveryFee;
  if (c.kind === "percent" && c.maxDiscount != null) d = Math.min(d, c.maxDiscount);
  return Math.max(0, Math.min(d, subtotal + deliveryFee));
}

/** Checks the rules that don't depend on who the customer is. Returns a customer-friendly reason, or null if fine. */
export function couponProblem(
  c: CouponRule,
  o: { subtotal: number; channel: "online" | "counter"; nowMs: number; fulfilment?: string },
  money: (n: number) => string,
): string | null {
  if (!c.active) return "This code is no longer active.";
  if (c.startsAt && o.nowMs < c.startsAt.getTime()) return "This code isn't active yet.";
  if (c.endsAt && o.nowMs > c.endsAt.getTime()) return "This code has expired.";
  if (c.channel !== "all" && c.channel !== o.channel) return c.channel === "online" ? "This code is for online orders only." : "This code is for orders at the counter only.";
  if (c.usageLimit != null && c.usedCount >= c.usageLimit) return "This code has been fully used.";
  if (o.subtotal < c.minOrder) return `This code needs an order of ${money(c.minOrder)} or more.`;
  if (c.kind === "free_delivery" && o.fulfilment && o.fulfilment !== "delivery") return "This code gives free delivery, so it only works on delivery orders.";
  return null;
}

/** Short label like "15% off (up to Rs 300)" for lists and the checkout. */
export function couponLabel(c: Pick<CouponRule, "kind" | "value" | "maxDiscount" | "minOrder">, money: (n: number) => string): string {
  const base = c.kind === "percent" ? `${c.value}% off${c.maxDiscount != null ? ` (up to ${money(c.maxDiscount)})` : ""}` : c.kind === "flat" ? `${money(c.value)} off` : "Free delivery";
  return c.minOrder > 0 ? `${base} on orders over ${money(c.minOrder)}` : base;
}
