/** Loyalty point sums shared by the server, the counter screen and tests. */

export type LoyaltyRules = { enabled: boolean; pointsPer100: number; pointValue: number; minRedeem: number; maxRedeemPercent: number };

/** Points earned on an order: food spend only (delivery fees don't earn), rounded down. */
export function pointsEarned(rules: LoyaltyRules, order: { total: number; deliveryFee: number }): number {
  if (!rules.enabled || rules.pointsPer100 <= 0) return 0;
  return Math.max(0, Math.floor(((order.total - order.deliveryFee) * rules.pointsPer100) / 100));
}

/** How many points can be spent on a bill, and what they take off. Zero when the balance is below the minimum. */
export function redeemable(rules: LoyaltyRules, balance: number, bill: number): { points: number; value: number } {
  if (!rules.enabled || balance <= 0 || balance < rules.minRedeem || bill <= 0) return { points: 0, value: 0 };
  const maxValue = Math.floor((bill * rules.maxRedeemPercent) / 100);
  const points = Math.min(balance, Math.floor(maxValue / rules.pointValue));
  return { points, value: Math.floor(points * rules.pointValue) };
}
