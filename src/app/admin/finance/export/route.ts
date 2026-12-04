import { requireAdmin } from "@/lib/auth";
import { EXPENSE_METHODS, listExpenses, monthRange, salesForExport } from "@/lib/finance";
import { getSettings } from "@/lib/data";
import { paymentLabel, vatBreakdown } from "@/lib/order-labels";
import { REGION } from "@/lib/region";

/** Neutralise spreadsheet formulas (CSV injection) and quote every cell. */
function cell(v: unknown) {
  let s = v == null ? "" : v instanceof Date ? v.toISOString() : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}
const day = (d: Date) => new Date(d.getTime() + REGION.utcOffsetMinutes * 60_000).toISOString().slice(0, 10);

/** Monthly CSV for the accountant: sales (bills) or expenses (purchases). */
export async function GET(req: Request) {
  const user = await requireAdmin(["owner"]);
  const url = new URL(req.url);
  const m = url.searchParams.get("m") ?? "";
  const kind = url.searchParams.get("kind") === "expenses" ? "expenses" : "sales";
  const range = monthRange(m);
  const lines: string[] = [];
  if (kind === "sales") {
    const { billing } = await getSettings();
    const rows = await salesForExport(user.tenantId, range.start, range.end);
    lines.push(["date", "bill_no", "order_no", "source", "type", "customer", "phone", "subtotal", "delivery", "discount", "total", "taxable", "vat", "payment"].map(cell).join(","));
    for (const o of rows) {
      const vat = billing.vatRegistered ? vatBreakdown(o.total, billing.vatRate) : null;
      lines.push(
        [day(o.paidAt ?? o.createdAt), o.billNumber, o.number, o.source, o.fulfilment, o.customerName, o.phone, o.subtotal, o.deliveryFee, o.discount, o.total, vat?.taxable ?? "", vat?.vat ?? "", paymentLabel(o.paymentMethod)]
          .map(cell)
          .join(","),
      );
    }
  } else {
    const rows = await listExpenses(user.tenantId, { start: range.start, end: range.end, limit: 50_000 });
    lines.push(["date", "category", "supplier", "supplier_bill_no", "amount", "vat", "paid_by", "paid", "note", "files", "entered_by"].map(cell).join(","));
    for (const e of rows.reverse()) {
      lines.push(
        [day(e.spentOn), e.category, e.supplier, e.reference, e.amount, e.vatAmount, EXPENSE_METHODS[e.paymentMethod], e.paid ? "yes" : "no", e.note, e.files.length, e.createdBy]
          .map(cell)
          .join(","),
      );
    }
  }
  return new Response("﻿" + lines.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${kind}-${m || "month"}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
