import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { CheckCircle2, ChefHat, Circle, Clock, MapPin, PackageCheck, Phone, Receipt, Truck } from "lucide-react";
import { hasDatabase } from "@/db";
import { getOrderByToken, STATUS_LABELS, type OrderStatus } from "@/lib/orders";
import { getMenu, getSettings } from "@/lib/data";
import { paymentAvailability } from "@/lib/checkout";
import { formatDateTime, npr, telHref, waLink } from "@/lib/format";
import { fulfilmentLabel, paymentLabel } from "@/lib/order-labels";
import { pointsEarned } from "@/lib/loyalty-math";
import { AutoRefresh, PaymentRetry, RateOrder, ReorderButton, type ReorderLine } from "./order-client";
import { RATING_TAGS, ratingForOrder } from "@/lib/ratings";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

const flow: { key: OrderStatus; icon: typeof Circle }[] = [
  { key: "new", icon: Clock },
  { key: "confirmed", icon: CheckCircle2 },
  { key: "preparing", icon: ChefHat },
  { key: "out_for_delivery", icon: Truck },
  { key: "delivered", icon: PackageCheck },
];

async function OrderView({ params, searchParams }: PageProps<"/order/[token]">) {
  await connection();
  const [{ token }, sp] = await Promise.all([params, searchParams]);
  if (!hasDatabase()) notFound();
  const found = await getOrderByToken(token);
  if (!found) notFound();
  const { order, items } = found;
  const [{ contact, loyalty }, payments, menu] = await Promise.all([getSettings(), paymentAvailability(), getMenu()]);
  const earned = order.status !== "cancelled" && order.customerId ? pointsEarned(loyalty, order) : 0;
  const counted = order.paymentStatus === "paid" || order.paymentMethod === "cod";
  // "Order again" uses today's menu and prices; dishes that are gone or sold out are skipped.
  const reorder: ReorderLine[] = [];
  for (const i of items) {
    const dish = menu.items.find((d) => d.id === i.menuItemId && d.isAvailable);
    if (!dish) continue;
    const variant = i.variant ? dish.variants.find((v) => v.name === i.variant) : null;
    if (i.variant && !variant) continue;
    reorder.push({ id: dish.id, slug: dish.slug, name: dish.name, variant: variant?.name ?? null, price: variant?.price ?? dish.price, qty: i.quantity });
  }

  const steps = order.fulfilment !== "delivery" ? flow.map((f) => (f.key === "out_for_delivery" ? { ...f, key: "ready" as OrderStatus } : f)) : flow;
  const currentIdx = steps.findIndex((f) => f.key === order.status);
  const unpaidOnline = (order.paymentMethod === "khalti" || order.paymentMethod === "esewa") && order.paymentStatus !== "paid";
  const done = order.status === "delivered" || order.status === "cancelled";
  const rated = order.status === "delivered" ? await ratingForOrder(order.id) : null;

  return (
    <div className="mx-auto max-w-3xl" data-hide-wa>
      {!done && <AutoRefresh seconds={20} />}
      <div className="text-center">
        {sp.placed && !unpaidOnline && <p className="eyebrow">Thank you, {order.customerName.split(" ")[0]}!</p>}
        <h1 className="h-display mt-2 text-4xl sm:text-5xl">Order {order.number}</h1>
        <p className="mt-3 text-ink-500">
          {fulfilmentLabel(order.fulfilment, order.tableLabel)} {order.scheduledFor && <>for {formatDateTime(order.scheduledFor)}</>}
        </p>
      </div>

      {unpaidOnline && order.status !== "cancelled" && (
        <PaymentRetry
          token={order.trackingToken}
          method={order.paymentMethod as "khalti" | "esewa"}
          status={order.paymentStatus}
          hadError={sp.payment === "error" || sp.payment === "failed"}
          payments={payments}
          total={order.total}
        />
      )}

      {order.status === "cancelled" ? (
        <div className="card mt-10 p-6 text-center">
          <p className="font-display text-xl font-semibold text-maroon-700">This order was cancelled</p>
          {order.cancelReason && <p className="mt-2 text-ink-700">Reason: {order.cancelReason}</p>}
          <p className="mt-2 text-sm text-ink-500">Sorry about that. Please call or WhatsApp us if you have any questions.</p>
        </div>
      ) : (
        <ol className="card mt-10 grid grid-cols-5 gap-2 p-6" aria-label="Order progress">
          {steps.map((st, i) => {
            const reached = i <= currentIdx;
            return (
              <li key={st.key} className="flex flex-col items-center text-center" aria-current={i === currentIdx ? "step" : undefined}>
                <span
                  className={`grid h-11 w-11 place-items-center rounded-full transition ${
                    reached ? "bg-maroon-600 text-cream-50" : "bg-cream-200 text-ink-500"
                  } ${i === currentIdx ? "ring-4 ring-brass-200" : ""}`}
                >
                  <st.icon className="h-5 w-5" />
                </span>
                <span className={`mt-2 text-xs sm:text-sm ${reached ? "font-semibold text-maroon-800" : "text-ink-500"}`}>{STATUS_LABELS[st.key]}</span>
              </li>
            );
          })}
        </ol>
      )}

      <div className="card mt-6 p-6 sm:p-8">
        <ul className="divide-y divide-cream-200">
          {items.map((i) => (
            <li key={i.id} className="flex justify-between gap-4 py-3">
              <span>
                <span className="font-semibold">{i.quantity} ×</span> {i.name}
                {i.variant && <span className="text-ink-500"> · {i.variant}</span>}
              </span>
              <span>{npr(i.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-4 space-y-1 border-t border-cream-200 pt-4 text-sm">
          <div className="flex justify-between">
            <dt className="text-ink-500">Subtotal</dt>
            <dd>{npr(order.subtotal)}</dd>
          </div>
          {order.fulfilment === "delivery" && (
            <div className="flex justify-between">
              <dt className="text-ink-500">Delivery</dt>
              <dd>{npr(order.deliveryFee)}</dd>
            </div>
          )}
          {order.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-ink-500">Discount{order.couponCode ? ` (${order.couponCode})` : ""}</dt>
              <dd>-{npr(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-2 text-lg font-semibold">
            <dt>Total</dt>
            <dd className="text-maroon-800">{npr(order.total)}</dd>
          </div>
          {order.refundedAmount > 0 && (
            <div className="flex justify-between text-leaf-600">
              <dt>Refunded to you</dt>
              <dd>{npr(order.refundedAmount)}</dd>
            </div>
          )}
          <div className="flex justify-between pt-1">
            <dt className="text-ink-500">Payment</dt>
            <dd className={order.paymentStatus === "paid" ? "font-semibold text-leaf-600" : "text-ink-700"}>
              {paymentLabel(order.paymentMethod)} ·{" "}
              {order.paymentStatus === "paid"
                ? "Paid"
                : order.paymentMethod === "cod"
                  ? "Pay on delivery"
                  : order.source === "pos"
                    ? "Pay at the counter"
                    : order.paymentStatus}
            </dd>
          </div>
        </dl>
        {earned > 0 && (
          <p className="mt-4 rounded-xl bg-brass-100/60 px-4 py-3 text-sm text-ink-700">
            {counted ? `You earned ${earned} loyalty points with this order.` : `You'll earn ${earned} loyalty points once this order is paid.`} Spend them at our
            counter by giving your mobile number.
          </p>
        )}
        {order.paymentStatus === "paid" && (
          <a href={`/receipt/${order.trackingToken}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-maroon-600 hover:underline">
            <Receipt className="h-4 w-4" /> View or print receipt{order.billNumber ? ` (${order.billNumber})` : ""}
          </a>
        )}
        {order.address && (
          <p className="mt-4 flex gap-2 text-sm text-ink-500">
            <MapPin className="h-4 w-4 shrink-0 text-brass-500" /> {order.address}
            {order.zoneName && ` (${order.zoneName})`}
          </p>
        )}
      </div>
      {order.status === "delivered" &&
        (rated ? (
          <p className="card mt-6 p-5 text-center text-ink-700">
            You rated this order {"★".repeat(rated.rating)}
            {"☆".repeat(5 - rated.rating)}. Thank you!
          </p>
        ) : (
          <RateOrder token={order.trackingToken} tags={RATING_TAGS} />
        ))}
      {done && <ReorderButton lines={reorder} skipped={items.length - reorder.length} />}

      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <a href={telHref(contact.phones[0])} className="btn-ghost">
          <Phone className="h-4 w-4" /> Call {contact.phones[0]}
        </a>
        <a href={waLink(contact.whatsapp, `Hi! About my order ${order.number}`)} className="btn-ghost">
          WhatsApp us about this order
        </a>
      </div>
      <p className="mt-6 text-center text-xs text-ink-500">Bookmark this page to track your order. It updates automatically.</p>
    </div>
  );
}

export default function OrderPage(props: PageProps<"/order/[token]">) {
  return (
    <div className="container-x py-14">
      <Suspense fallback={<div className="mx-auto h-96 max-w-3xl animate-pulse rounded-3xl bg-cream-200/60" />}>
        <OrderView {...props} />
      </Suspense>
    </div>
  );
}
