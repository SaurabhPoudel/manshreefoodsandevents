import { describe, expect, it } from "vitest";
import { couponDiscount, couponLabel, couponProblem, normalizeCode, type CouponRule } from "./coupon-math";

const money = (n: number) => `Rs ${n}`;
const base: CouponRule = {
  code: "DASHAIN15",
  kind: "percent",
  value: 15,
  minOrder: 0,
  maxDiscount: null,
  startsAt: null,
  endsAt: null,
  usageLimit: null,
  usedCount: 0,
  channel: "all",
  active: true,
};
const order = { subtotal: 1000, channel: "online" as const, nowMs: Date.UTC(2026, 9, 10) };

describe("coupons", () => {
  it("normalises codes", () => expect(normalizeCode(" dashain 15 ")).toBe("DASHAIN15"));

  it("works out percentage, flat and free delivery discounts", () => {
    expect(couponDiscount(base, 1000, 100)).toBe(150);
    expect(couponDiscount({ ...base, maxDiscount: 100 }, 1000, 100)).toBe(100);
    expect(couponDiscount({ ...base, kind: "flat", value: 200 }, 1000, 100)).toBe(200);
    expect(couponDiscount({ ...base, kind: "flat", value: 5000 }, 1000, 100)).toBe(1100);
    expect(couponDiscount({ ...base, kind: "free_delivery" }, 1000, 100)).toBe(100);
    expect(couponDiscount({ ...base, kind: "free_delivery" }, 1000, 0)).toBe(0);
  });

  it("checks status, dates, channel, limits and minimum order", () => {
    expect(couponProblem(base, order, money)).toBeNull();
    expect(couponProblem({ ...base, active: false }, order, money)).toMatch(/no longer active/);
    expect(couponProblem({ ...base, startsAt: new Date(Date.UTC(2026, 9, 11)) }, order, money)).toMatch(/isn't active yet/);
    expect(couponProblem({ ...base, endsAt: new Date(Date.UTC(2026, 9, 9)) }, order, money)).toMatch(/expired/);
    expect(couponProblem({ ...base, channel: "counter" }, order, money)).toMatch(/counter only/);
    expect(couponProblem({ ...base, usageLimit: 5, usedCount: 5 }, order, money)).toMatch(/fully used/);
    expect(couponProblem({ ...base, minOrder: 1500 }, order, money)).toBe("This code needs an order of Rs 1500 or more.");
    expect(couponProblem({ ...base, kind: "free_delivery" }, { ...order, fulfilment: "pickup" }, money)).toMatch(/delivery orders/);
  });

  it("describes the offer", () => {
    expect(couponLabel({ ...base, maxDiscount: 300, minOrder: 1000 }, money)).toBe("15% off (up to Rs 300) on orders over Rs 1000");
    expect(couponLabel({ ...base, kind: "free_delivery" }, money)).toBe("Free delivery");
  });
});
