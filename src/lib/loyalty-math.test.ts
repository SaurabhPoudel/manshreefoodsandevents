import { describe, expect, it } from "vitest";
import { pointsEarned, redeemable, type LoyaltyRules } from "./loyalty-math";

const rules: LoyaltyRules = { enabled: true, pointsPer100: 5, pointValue: 1, minRedeem: 100, maxRedeemPercent: 50 };

describe("loyalty points", () => {
  it("earns on food spend only, rounded down", () => {
    expect(pointsEarned(rules, { total: 1100, deliveryFee: 100 })).toBe(50);
    expect(pointsEarned(rules, { total: 139, deliveryFee: 0 })).toBe(6);
    expect(pointsEarned({ ...rules, enabled: false }, { total: 1000, deliveryFee: 0 })).toBe(0);
  });

  it("spends up to the bill limit and never below the minimum balance", () => {
    expect(redeemable(rules, 80, 1000)).toEqual({ points: 0, value: 0 });
    expect(redeemable(rules, 300, 1000)).toEqual({ points: 300, value: 300 });
    expect(redeemable(rules, 900, 1000)).toEqual({ points: 500, value: 500 });
    expect(redeemable({ ...rules, pointValue: 0.5 }, 900, 1000)).toEqual({ points: 900, value: 450 });
    expect(redeemable({ ...rules, pointValue: 2 }, 900, 1000)).toEqual({ points: 250, value: 500 });
  });
});
