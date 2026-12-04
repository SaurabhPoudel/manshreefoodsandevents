/** Catering quote sums and labels, shared by admin, the customer's quote page and tests. */

export type QuoteLine = { name: string; qty: number; unit: string; price: number };

export const EVENT_STATUS_LABELS = {
  new: "New request",
  quoted: "Quote sent",
  accepted: "Quote accepted",
  confirmed: "Confirmed (advance paid)",
  completed: "Completed",
  cancelled: "Cancelled",
  lost: "Not booked",
} as const;
export type EventStatus = keyof typeof EVENT_STATUS_LABELS;

export const EVENT_PAYMENT_METHODS = { cash: "Cash", qr: "QR payment", bank: "Bank transfer", esewa: "eSewa", khalti: "Khalti", cheque: "Cheque" } as const;

export function quoteTotals(lines: QuoteLine[], discount: number) {
  const subtotal = lines.reduce((a, l) => a + Math.round(l.qty * l.price), 0);
  const d = Math.min(Math.max(0, discount), subtotal);
  return { subtotal, discount: d, total: subtotal - d };
}

/** Advance needed, rounded up to the nearest 100 so it is an easy amount to pay. */
export function depositFor(total: number, percent: number) {
  if (total <= 0 || percent <= 0) return 0;
  return Math.min(total, Math.ceil((total * percent) / 100 / 100) * 100);
}

/** Where the money stands: paid so far, balance left, and whether the advance is covered. */
export function eventBalance(e: { total: number; depositDue: number }, paid: number) {
  return { paid, balance: Math.max(0, e.total - paid), depositCovered: paid >= e.depositDue && e.depositDue > 0 };
}
