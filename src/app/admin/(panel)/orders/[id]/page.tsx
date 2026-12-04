import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getOrderById, STATUS_LABELS, type OrderStatus } from "@/lib/orders";
import { ratingForOrder } from "@/lib/ratings";
import { REFUND_METHODS, refundsForOrder } from "@/lib/refunds";
import { RefundForm } from "@/components/admin/refund-form";
import { Badge, Loading, PageTitle, Panel } from "@/components/admin/ui";
import { OrderActions } from "@/components/admin/order-actions";
import { OrderPrintButtons } from "@/components/admin/order-print";
import { formatDateTime, npr, siteUrl, waLink } from "@/lib/format";
import { REGION } from "@/lib/region";
import { fulfilmentLabel, paymentLabel } from "@/lib/order-labels";
import { getSettings } from "@/lib/data";
import { setOrderPaid, setOrderStatus } from "@/app/admin/actions";

// Cancelling needs a reason, so it lives in the Cancel button rather than this list.
const all: OrderStatus[] = [
  "new",
  "confirmed",
  "preparing",
  "ready",
  "out_for_delivery",
  "delivered",
];

async function OrderDetail({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await requireAdmin();
  const { id } = await params;
  const found = await getOrderById(user.tenantId, id).catch(() => null);
  if (!found) notFound();
  const { order, items } = found;
  const track = siteUrl(`/order/${order.trackingToken}`);
  const [settings, rating, refunds] = await Promise.all([getSettings(), ratingForOrder(order.id), refundsForOrder(order.id)]);
  const reasons = settings.ordering.cancelReasons;
  const canRefund =
    (user.role === "owner" || user.role === "manager") &&
    (order.paymentStatus === "paid" || (order.paymentMethod === "cod" && order.status === "delivered")) &&
    order.refundedAmount < order.total;
  return (
    <>
      <PageTitle
        title={`Order ${order.number}`}
        actions={
          <OrderActions
            id={order.id}
            number={order.number}
            status={order.status}
            fulfilment={order.fulfilment}
            reasons={reasons}
          />
        }
      >
        Placed {formatDateTime(order.createdAt)} ·{" "}
        <Link href="/admin/orders" className="text-maroon-600">
          Back to orders
        </Link>
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_360px] [&>*]:min-w-0">
        <Panel title="Items">
          <ul className="divide-y divide-cream-200">
            {items.map((i) => (
              <li key={i.id} className="flex justify-between py-3">
                <span>
                  <span className="font-semibold">{i.quantity} ×</span> {i.name}
                  {i.variant && (
                    <span className="text-ink-500"> ({i.variant})</span>
                  )}
                  <span className="block text-xs text-ink-500">
                    {npr(i.unitPrice)} each
                  </span>
                </span>
                <span className="font-semibold">{npr(i.lineTotal)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-1 border-t border-cream-200 pt-4 text-sm">
            <div className="flex justify-between">
              <dt>Subtotal</dt>
              <dd>{npr(order.subtotal)}</dd>
            </div>
            {order.fulfilment === "delivery" && (
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd>{npr(order.deliveryFee)}</dd>
              </div>
            )}
            {order.discount > 0 && (
              <div className="flex justify-between">
                <dt>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
                <dd>-{npr(order.discount)}</dd>
              </div>
            )}
            <div className="flex justify-between text-lg font-semibold">
              <dt>Total</dt>
              <dd>{npr(order.total)}</dd>
            </div>
          </dl>
          {order.notes && (
            <p className="mt-4 rounded-xl bg-cream-100 p-3 text-sm">
              Note: {order.notes}
            </p>
          )}
        </Panel>
        <div className="space-y-6">
          {rating && (
            <Panel title="Customer rating">
              <p className="text-2xl text-brass-500" aria-label={`${rating.rating} out of 5`}>
                {"★".repeat(rating.rating)}
                <span className="text-cream-300">{"★".repeat(5 - rating.rating)}</span>
              </p>
              {rating.tags && rating.tags.length > 0 && <p className="mt-1 text-sm text-ink-700">{rating.tags.join(" · ")}</p>}
              {rating.comment && <p className="mt-2 rounded-xl bg-cream-100 p-3 text-sm">“{rating.comment}”</p>}
            </Panel>
          )}
          {(refunds.length > 0 || canRefund) && (
            <Panel title="Refunds">
              {refunds.length > 0 && (
                <ul className="mb-4 space-y-2 text-sm">
                  {refunds.map((r) => (
                    <li key={r.id}>
                      <span className="font-semibold">{npr(r.amount)}</span> · {REFUND_METHODS[r.method]} · {formatDateTime(r.createdAt)}
                      <span className="block text-ink-500">
                        {r.reason}
                        {r.reference ? ` · ${r.reference}` : ""}
                        {r.createdBy ? ` · by ${r.createdBy}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {canRefund && <RefundForm orderId={order.id} left={order.total - order.refundedAmount} paidWith={order.paymentMethod} />}
            </Panel>
          )}
          <Panel title="Customer">
            <p className="font-semibold">{order.customerName}</p>
            {order.phone && (
            <p>
              <a
                className="text-maroon-700"
                href={`tel:+${REGION.phoneCountryCode}${order.phone}`}
              >
                {order.phone}
              </a>
              {" · "}
              <a
                className="text-maroon-700"
                href={waLink(
                  `${REGION.phoneCountryCode}${order.phone}`,
                  `Namaste ${order.customerName}! Your ${settings.brand.shortName} order ${order.number}: ${track}`,
                )}
              >
                WhatsApp
              </a>
            </p>
            )}
            {order.email && (
              <p className="text-sm text-ink-500">{order.email}</p>
            )}
            <p className="mt-3 text-sm">
              {order.source === "pos" && "Counter order · "}
              {order.fulfilment === "delivery"
                ? `${order.address ?? ""} (${order.zoneName ?? ""})`
                : fulfilmentLabel(order.fulfilment, order.tableLabel)}
            </p>
            {order.scheduledFor && (
              <p className="mt-1 text-sm font-semibold">
                For {formatDateTime(order.scheduledFor)}
              </p>
            )}
            {order.takenBy && <p className="mt-1 text-xs text-ink-500">Taken by {order.takenBy}</p>}
          </Panel>
          <Panel title="Status">
            <div className="mb-3 flex flex-wrap gap-2">
              <Badge value={order.status} label={STATUS_LABELS[order.status]} />
              <Badge
                value={order.paymentStatus}
                label={`${paymentLabel(order.paymentMethod)} ${order.paymentStatus}`}
              />
            </div>
            {order.status === "cancelled" && (
              <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                Cancelled{order.cancelledBy ? ` by ${order.cancelledBy}` : ""}
                {order.cancelledAt
                  ? `, ${formatDateTime(order.cancelledAt)}`
                  : ""}
                : <strong>{order.cancelReason ?? "no reason recorded"}</strong>
              </p>
            )}
            {order.status !== "cancelled" && (
              <form
                action={async (f: FormData) => {
                  "use server";
                  await setOrderStatus(
                    order.id,
                    String(f.get("status")) as OrderStatus,
                  );
                }}
                className="flex gap-2"
              >
                <select
                  name="status"
                  defaultValue={order.status}
                  className="input py-2"
                >
                  {all.map((st) => (
                    <option key={st} value={st}>
                      {STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
                <button className="btn-primary px-4 py-2">Set</button>
              </form>
            )}
            {order.paymentStatus !== "paid" && (
              <form
                action={async () => {
                  "use server";
                  await setOrderPaid(order.id);
                }}
                className="mt-3"
              >
                <button className="btn-ghost w-full py-2">Mark as paid</button>
              </form>
            )}
            <OrderPrintButtons orderId={order.id} paid={order.paymentStatus === "paid"} billNumber={order.billNumber} token={order.trackingToken} />
            {order.paymentRef && (
              <p className="mt-3 text-xs break-all text-ink-500">
                Payment ref: {order.paymentRef}
              </p>
            )}
            <p className="mt-3 text-xs break-all text-ink-500">
              Customer tracking link:{" "}
              <a href={track} className="text-maroon-600">
                {track}
              </a>
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function Page(props: PageProps<"/admin/orders/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <OrderDetail params={props.params} />
    </Suspense>
  );
}
