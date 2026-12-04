/**
 * Plain-text layouts for slips: kitchen tickets (KOT), customer receipts and a test page.
 * One layout feeds both outputs: ESC/POS bytes for a thermal printer, and the browser's own print dialog.
 * Client-safe: no server imports.
 */
import { REGION } from "@/lib/region";
import { formatDateTime } from "@/lib/format";
import { fulfilmentLabel, paymentLabel, vatBreakdown } from "@/lib/order-labels";

export type Align = "left" | "center" | "right";
export type Line =
  | { kind: "text"; text: string; align?: Align; bold?: boolean; big?: boolean }
  | { kind: "pair"; left: string; right: string; bold?: boolean; big?: boolean }
  | { kind: "rule"; char?: string }
  | { kind: "feed"; lines: number };

/** Characters per line in the printer's normal font: 32 for 58 mm paper, 42 or 48 for 80 mm. */
export type Columns = 32 | 42 | 48;
export const COLUMN_CHOICES: { value: Columns; label: string }[] = [
  { value: 32, label: "58 mm (32 characters a line)" },
  { value: 42, label: "80 mm, compact (42 a line)" },
  { value: 48, label: "80 mm (48 characters a line)" },
];

/** Big text is printed at double width, so it fits half as many characters. */
export const widthFor = (cols: number, big?: boolean) => (big ? Math.floor(cols / 2) : cols);

/** Breaks text into lines no longer than `width`, splitting long words if needed. */
export function wrap(text: string, width: number): string[] {
  const out: string[] = [];
  for (const para of text.split(/\r?\n/)) {
    let line = "";
    for (let word of para.split(/\s+/).filter(Boolean)) {
      while (word.length > width) {
        if (line) {
          out.push(line);
          line = "";
        }
        out.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (!line) line = word;
      else if (line.length + 1 + word.length <= width) line += " " + word;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

/** Left text and right text on one row; the left side wraps if both don't fit. */
export function pairRows(left: string, right: string, width: number): string[] {
  if (left.length + 1 + right.length <= width) return [left + " ".repeat(width - left.length - right.length) + right];
  const lefts = wrap(left, Math.max(1, width - right.length - 1));
  const last = lefts.pop() ?? "";
  return [...lefts, last + " ".repeat(Math.max(1, width - last.length - right.length)) + right];
}

/** Renders lines to fixed-width rows: what the slip looks like, used by tests and the browser preview. */
export function toRows(lines: Line[], cols: number): { text: string; bold?: boolean; big?: boolean }[] {
  const rows: { text: string; bold?: boolean; big?: boolean }[] = [];
  for (const l of lines) {
    if (l.kind === "rule") rows.push({ text: (l.char ?? "-").repeat(cols) });
    else if (l.kind === "feed") for (let i = 0; i < l.lines; i++) rows.push({ text: "" });
    else if (l.kind === "pair") {
      const w = widthFor(cols, l.big);
      for (const t of pairRows(l.left, l.right, w)) rows.push({ text: t, bold: l.bold, big: l.big });
    } else {
      const w = widthFor(cols, l.big);
      for (const t of wrap(l.text, w)) {
        const pad = w - t.length;
        const text = l.align === "center" ? " ".repeat(Math.floor(pad / 2)) + t : l.align === "right" ? " ".repeat(pad) + t : t;
        rows.push({ text, bold: l.bold, big: l.big });
      }
    }
  }
  return rows;
}

const amount = (n: number) => n.toLocaleString(REGION.numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const whole = (n: number) => n.toLocaleString(REGION.numberLocale);

export type TicketData = {
  number: string;
  createdAt: string;
  scheduledFor: string | null;
  fulfilment: string;
  tableLabel: string | null;
  source: string;
  customerName: string;
  phone: string;
  address: string | null;
  zoneName: string | null;
  notes: string | null;
  items: { name: string; variant: string | null; quantity: number }[];
  takenBy?: string | null;
};

/** Kitchen order ticket: big order number and type, items in large text, notes stand out. No prices. */
export function kitchenTicket(o: TicketData, opts: { copyLabel?: string } = {}): Line[] {
  const lines: Line[] = [
    { kind: "text", text: "KITCHEN ORDER", align: "center", bold: true },
    ...(opts.copyLabel ? [{ kind: "text", text: opts.copyLabel, align: "center" } as Line] : []),
    { kind: "rule", char: "=" },
    { kind: "pair", left: o.number, right: fulfilmentLabel(o.fulfilment, o.tableLabel), bold: true, big: true },
    { kind: "text", text: `Placed ${formatDateTime(o.createdAt)}${o.source === "pos" ? " at counter" : " online"}` },
  ];
  lines.push({ kind: "text", text: o.scheduledFor ? `FOR ${formatDateTime(o.scheduledFor).toUpperCase()}` : "As soon as possible", bold: true });
  if (o.takenBy) lines.push({ kind: "text", text: `Taken by ${o.takenBy}` });
  lines.push({ kind: "rule" });
  for (const i of o.items) {
    lines.push({ kind: "text", text: `${i.quantity} x ${i.name}${i.variant ? ` (${i.variant})` : ""}`, bold: true, big: true });
  }
  lines.push({ kind: "rule" });
  if (o.notes) lines.push({ kind: "text", text: `NOTE: ${o.notes}`, bold: true, big: true }, { kind: "rule" });
  const who = o.source === "pos" && !o.phone ? "" : [o.customerName, o.phone].filter(Boolean).join("  ");
  if (who) lines.push({ kind: "text", text: who });
  if (o.fulfilment === "delivery" && o.address) lines.push({ kind: "text", text: `${o.address}${o.zoneName ? ` (${o.zoneName})` : ""}` });
  return lines;
}

export type ReceiptData = {
  shop: { name: string; legalName: string; address: string; phones: string[]; pan: string; vatRegistered: boolean; vatRate: number; footer: string };
  order: {
    number: string;
    billNumber: string | null;
    status: string;
    source: string;
    fulfilment: string;
    tableLabel: string | null;
    customerName: string;
    phone: string;
    takenBy: string | null;
    createdAt: string;
    paidAt: string | null;
    paymentStatus: string;
    paymentMethod: string;
    subtotal: number;
    deliveryFee: number;
    discount: number;
    couponCode?: string | null;
    total: number;
    amountTendered: number | null;
    cancelReason: string | null;
  };
  items: { name: string; variant: string | null; quantity: number; unitPrice: number; lineTotal: number }[];
};

/** Customer receipt or tax invoice, matching the on-screen receipt page. */
export function receipt({ shop, order, items }: ReceiptData, cols: number): Line[] {
  const paid = order.paymentStatus === "paid";
  const cancelled = order.status === "cancelled";
  const title = cancelled ? "CANCELLED ORDER" : !paid ? "ORDER (NOT PAID YET)" : shop.vatRegistered ? "TAX INVOICE" : "RECEIPT";
  const vat = shop.vatRegistered ? vatBreakdown(order.total, shop.vatRate) : null;
  const walkIn = order.source === "pos" && !order.phone;
  const lines: Line[] = [{ kind: "text", text: shop.legalName || shop.name, align: "center", bold: true, big: true }];
  if (shop.address) lines.push({ kind: "text", text: shop.address, align: "center" });
  if (shop.phones.length) lines.push({ kind: "text", text: `Tel: ${shop.phones.join(", ")}`, align: "center" });
  if (shop.pan) lines.push({ kind: "text", text: `${shop.vatRegistered ? "VAT" : "PAN"} No: ${shop.pan}`, align: "center" });
  lines.push({ kind: "rule" }, { kind: "text", text: title, align: "center", bold: true }, { kind: "rule" });
  if (order.billNumber) lines.push({ kind: "pair", left: "Bill no", right: order.billNumber, bold: true });
  lines.push(
    { kind: "pair", left: "Order", right: order.number },
    { kind: "pair", left: "Date", right: formatDateTime(order.paidAt ?? order.createdAt) },
    { kind: "pair", left: "Type", right: fulfilmentLabel(order.fulfilment, order.tableLabel) },
  );
  if (!walkIn) lines.push({ kind: "pair", left: "Customer", right: order.customerName });
  if (order.takenBy) lines.push({ kind: "pair", left: "Served by", right: order.takenBy });
  lines.push({ kind: "rule" });

  // Item name on its own line(s), then "qty x rate ... amount" underneath, so long Newari dish names never squeeze the numbers.
  for (const i of items) {
    lines.push({ kind: "text", text: `${i.name}${i.variant ? ` (${i.variant})` : ""}` });
    lines.push({ kind: "pair", left: `  ${i.quantity} x ${whole(i.unitPrice)}`, right: whole(i.lineTotal) });
  }
  lines.push({ kind: "rule" }, { kind: "pair", left: "Subtotal", right: amount(order.subtotal) });
  if (order.deliveryFee > 0) lines.push({ kind: "pair", left: "Delivery", right: amount(order.deliveryFee) });
  if (order.discount > 0) lines.push({ kind: "pair", left: order.couponCode ? `Discount (${order.couponCode})` : "Discount", right: `-${amount(order.discount)}` });
  if (vat) {
    lines.push({ kind: "pair", left: "Taxable amount", right: amount(vat.taxable) }, { kind: "pair", left: `VAT ${shop.vatRate}%`, right: amount(vat.vat) });
  }
  lines.push({ kind: "rule", char: "=" }, { kind: "pair", left: `TOTAL ${REGION.currencyCode}`, right: amount(order.total), bold: true, big: cols >= 32 });
  if (paid) lines.push({ kind: "pair", left: "Paid by", right: paymentLabel(order.paymentMethod) });
  if (paid && order.paymentMethod === "cash" && order.amountTendered != null) {
    lines.push(
      { kind: "pair", left: "Cash received", right: amount(order.amountTendered) },
      { kind: "pair", left: "Change", right: amount(Math.max(0, order.amountTendered - order.total)) },
    );
  }
  if (vat) lines.push({ kind: "text", text: "Prices include VAT." });
  if (cancelled && order.cancelReason) lines.push({ kind: "text", text: `Cancelled: ${order.cancelReason}`, bold: true });
  if (shop.footer) lines.push({ kind: "rule" }, { kind: "text", text: shop.footer, align: "center" });
  lines.push({ kind: "text", text: shop.name, align: "center" });
  return lines;
}

export function testPage(shopName: string, cols: number): Line[] {
  return [
    { kind: "text", text: "PRINTER TEST", align: "center", bold: true, big: true },
    { kind: "text", text: shopName, align: "center" },
    { kind: "rule" },
    { kind: "text", text: `Paper width: ${cols} characters per line` },
    { kind: "text", text: "1234567890".repeat(5).slice(0, cols) },
    { kind: "pair", left: "Left", right: "Right" },
    { kind: "text", text: "Bold text", bold: true },
    { kind: "text", text: "Big text", big: true },
    { kind: "rule" },
    { kind: "text", text: `Printed ${formatDateTime(new Date())}`, align: "center" },
  ];
}
