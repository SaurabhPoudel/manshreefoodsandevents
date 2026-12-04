import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { hasDatabase } from "@/db";
import { getOrderByToken } from "@/lib/orders";
import { getSettings } from "@/lib/data";
import { formatDateTime } from "@/lib/format";
import { fulfilmentLabel, paymentLabel, vatBreakdown } from "@/lib/order-labels";
import { REGION } from "@/lib/region";
import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Receipt", robots: { index: false, follow: false } };

const money = (n: number) => n.toLocaleString(REGION.numberLocale, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

async function ReceiptView({ params, searchParams }: PageProps<"/receipt/[token]">) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!hasDatabase()) notFound();
  const found = await getOrderByToken(token);
  if (!found) notFound();
  const { order, items } = found;
  const { brand, contact, billing } = await getSettings();
  const paid = order.paymentStatus === "paid";
  const cancelled = order.status === "cancelled";
  const title = cancelled ? "Cancelled order" : !paid ? "Order (not paid yet)" : billing.vatRegistered ? "Tax invoice" : "Receipt";
  const vat = billing.vatRegistered ? vatBreakdown(order.total, billing.vatRate) : null;
  const walkIn = order.source === "pos" && !order.phone;
  const change = order.amountTendered != null ? order.amountTendered - order.total : 0;

  return (
    <main className="receipt mx-auto my-6 w-full max-w-[80mm] bg-white px-4 py-5 font-mono text-[12px] leading-snug text-black shadow-soft print:my-0 print:max-w-none print:px-0 print:py-0 print:shadow-none">
      <style>{`
        @page { size: 80mm auto; margin: 3mm; }
        @media print { html, body { background: #fff !important; } .no-print { display: none !important; } }
      `}</style>
      <header className="text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand.logoUrl || "/brand/logo-160.webp"} alt="" className="mx-auto mb-1 h-14 w-14 object-contain grayscale" />
        <p className="text-[15px] font-bold">{billing.legalName || brand.name}</p>
        {contact.address && <p>{contact.address}</p>}
        {contact.phones.length > 0 && <p>Tel: {contact.phones.join(", ")}</p>}
        {billing.pan && (
          <p>
            {billing.vatRegistered ? "VAT" : "PAN"} No: {billing.pan}
          </p>
        )}
        <p className="mt-2 border-y border-dashed border-black py-1 text-[13px] font-bold tracking-wide uppercase">{title}</p>
      </header>

      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2">
        {order.billNumber && (
          <>
            <dt>Bill no</dt>
            <dd className="text-right font-bold">{order.billNumber}</dd>
          </>
        )}
        <dt>Order</dt>
        <dd className="text-right">{order.number}</dd>
        <dt>Date</dt>
        <dd className="text-right">{formatDateTime(order.paidAt ?? order.createdAt)}</dd>
        <dt>Type</dt>
        <dd className="text-right">{fulfilmentLabel(order.fulfilment, order.tableLabel)}</dd>
        {!walkIn && (
          <>
            <dt>Customer</dt>
            <dd className="text-right">{order.customerName}</dd>
          </>
        )}
        {order.takenBy && (
          <>
            <dt>Served by</dt>
            <dd className="text-right">{order.takenBy}</dd>
          </>
        )}
      </dl>

      <table className="mt-2 w-full border-t border-dashed border-black">
        <thead>
          <tr className="border-b border-dashed border-black text-left">
            <th className="py-1 font-bold">Item</th>
            <th className="py-1 text-right font-bold">Qty</th>
            <th className="py-1 text-right font-bold">Rate</th>
            <th className="py-1 text-right font-bold">Amt</th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.id} className="align-top">
              <td className="py-0.5 pr-1">
                {i.name}
                {i.variant ? ` (${i.variant})` : ""}
              </td>
              <td className="py-0.5 text-right">{i.quantity}</td>
              <td className="py-0.5 text-right">{i.unitPrice.toLocaleString(REGION.numberLocale)}</td>
              <td className="py-0.5 text-right">{i.lineTotal.toLocaleString(REGION.numberLocale)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-2 border-t border-dashed border-black pt-1">
        <dt>Subtotal</dt>
        <dd className="text-right">{money(order.subtotal)}</dd>
        {order.deliveryFee > 0 && (
          <>
            <dt>Delivery</dt>
            <dd className="text-right">{money(order.deliveryFee)}</dd>
          </>
        )}
        {order.discount > 0 && (
          <>
            <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
            <dd className="text-right">-{money(order.discount)}</dd>
          </>
        )}
        {vat && (
          <>
            <dt>Taxable amount</dt>
            <dd className="text-right">{money(vat.taxable)}</dd>
            <dt>VAT {billing.vatRate}%</dt>
            <dd className="text-right">{money(vat.vat)}</dd>
          </>
        )}
        <dt className="border-t border-black pt-1 text-[14px] font-bold">TOTAL ({REGION.currencyCode})</dt>
        <dd className="border-t border-black pt-1 text-right text-[14px] font-bold">{money(order.total)}</dd>
        {paid && (
          <>
            <dt>Paid by</dt>
            <dd className="text-right">{paymentLabel(order.paymentMethod)}</dd>
          </>
        )}
        {paid && order.amountTendered != null && order.paymentMethod === "cash" && (
          <>
            <dt>Cash received</dt>
            <dd className="text-right">{money(order.amountTendered)}</dd>
            <dt>Change</dt>
            <dd className="text-right">{money(Math.max(0, change))}</dd>
          </>
        )}
      </dl>
      {order.refundedAmount > 0 && (
        <p className="mt-1 font-bold">
          Refunded: {money(order.refundedAmount)}
          {order.refundedAmount >= order.total ? " (full refund)" : ""}
        </p>
      )}
      {vat && <p className="mt-1 text-[11px]">Prices include VAT.</p>}
      {cancelled && order.cancelReason && <p className="mt-2 font-bold">Cancelled: {order.cancelReason}</p>}

      {billing.receiptFooter && <p className="mt-3 border-t border-dashed border-black pt-2 text-center">{billing.receiptFooter}</p>}
      <p className="mt-1 text-center text-[11px]">{brand.name}</p>

      <PrintButton auto={sp.print === "1"} />
    </main>
  );
}

export default function ReceiptPage(props: PageProps<"/receipt/[token]">) {
  return (
    <div className="min-h-dvh bg-cream-100 py-2 print:bg-white print:py-0">
      <Suspense fallback={<p className="p-10 text-center text-ink-500">Loading receipt…</p>}>
        <ReceiptView {...props} />
      </Suspense>
    </div>
  );
}
