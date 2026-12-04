import Link from "next/link";
import { MapPin, Phone } from "lucide-react";
import { Badge } from "./ui";
import { OrderActions } from "./order-actions";
import { formatDateTime, npr, telHref } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders";
import { fulfilmentLabel, paymentLabel } from "@/lib/order-labels";
import type { listOrders } from "@/lib/admin-data";

type Order = Awaited<ReturnType<typeof listOrders>>[number];

export function OrderCard({ order, reasons }: { order: Order; reasons: string[] }) {
  return (
    <article className="rounded-2xl bg-white p-5 shadow-soft ring-1 ring-maroon-900/5">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href={`/admin/orders/${order.id}`} className="font-display text-lg font-semibold text-maroon-800 hover:underline">
            {order.number}
          </Link>
          <p className="text-xs text-ink-500">Placed {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <Badge value={order.status} label={STATUS_LABELS[order.status]} />
          <Badge value={order.paymentStatus} label={`${paymentLabel(order.paymentMethod)} ${order.paymentStatus}`} />
        </div>
      </header>
      <p className="mt-3 rounded-xl bg-brass-100/70 px-3 py-2 text-sm font-semibold text-maroon-800">
        {order.source === "pos" && "Counter · "}
        {fulfilmentLabel(order.fulfilment, order.tableLabel)} {order.scheduledFor ? formatDateTime(order.scheduledFor) : "now"}
      </p>
      <ul className="mt-3 space-y-1 text-sm">
        {order.items.map((i) => (
          <li key={i.id}>
            <span className="font-semibold">{i.quantity} ×</span> {i.name}
            {i.variant && <span className="text-ink-500"> ({i.variant})</span>}
          </li>
        ))}
      </ul>
      {order.notes && <p className="mt-2 rounded-lg bg-cream-100 px-3 py-2 text-sm text-ink-700">“{order.notes}”</p>}
      <div className="mt-3 space-y-1 text-sm text-ink-700">
        <p className="flex items-center gap-2">
          <Phone className="h-4 w-4 text-brass-500" /> {order.customerName}
          {order.phone && (
            <>
              {" · "}
              <a href={telHref(order.phone)} className="font-semibold text-maroon-700">
                {order.phone}
              </a>
            </>
          )}
        </p>
        {order.address && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brass-500" /> {order.address} {order.zoneName && `(${order.zoneName})`}
          </p>
        )}
      </div>
      <footer className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-cream-200 pt-4">
        <span className="font-display text-xl font-semibold">{npr(order.total)}</span>
        <OrderActions id={order.id} number={order.number} status={order.status} fulfilment={order.fulfilment} reasons={reasons} />
      </footer>
    </article>
  );
}
