/** Display labels shared by admin, kitchen, receipts and customer pages. Safe to import on the client. */

export type Fulfilment = "delivery" | "pickup" | "dine_in";
export type PaymentMethod = "cod" | "khalti" | "esewa" | "cash" | "qr";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cod: "Cash on delivery",
  khalti: "Khalti",
  esewa: "eSewa",
  cash: "Cash",
  qr: "QR payment",
};

export function paymentLabel(method: string) {
  return PAYMENT_LABELS[method as PaymentMethod] ?? method;
}

export function fulfilmentLabel(f: string, table?: string | null) {
  if (f === "dine_in") return table ? `Dine-in · ${table}` : "Dine-in";
  if (f === "pickup") return "Takeaway";
  return "Delivery";
}

/** The next kitchen step for an order, worded for how it leaves the kitchen. */
export function nextKitchenStep(status: string, fulfilment: string): { to: "preparing" | "ready" | "out_for_delivery" | "delivered"; label: string } | null {
  switch (status) {
    case "new":
      return { to: "preparing", label: "Accept and cook" };
    case "confirmed":
      return { to: "preparing", label: "Start cooking" };
    case "preparing":
      if (fulfilment === "delivery") return { to: "out_for_delivery", label: "Sent for delivery" };
      return { to: "ready", label: fulfilment === "dine_in" ? "Ready to serve" : "Ready for pickup" };
    case "ready":
      return { to: "delivered", label: fulfilment === "dine_in" ? "Served" : "Picked up" };
    case "out_for_delivery":
      return { to: "delivered", label: "Delivered" };
    default:
      return null;
  }
}

/** Splits a VAT-inclusive total into taxable amount and VAT, to the paisa. */
export function vatBreakdown(total: number, ratePercent: number) {
  const taxable = Math.round((total / (1 + ratePercent / 100)) * 100) / 100;
  return { taxable, vat: Math.round((total - taxable) * 100) / 100 };
}

/** Quick cash amounts to offer for a bill: exact, then the next round notes. */
export function cashSuggestions(total: number) {
  const out = new Set<number>([total]);
  for (const step of [50, 100, 500, 1000]) {
    const up = Math.ceil(total / step) * step;
    if (up > total) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 5);
}
