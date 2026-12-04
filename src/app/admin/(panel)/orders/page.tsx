import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { listOrders } from "@/lib/admin-data";
import { Badge, Loading, PageTitle } from "@/components/admin/ui";
import { formatDateTime, npr } from "@/lib/format";
import { STATUS_LABELS } from "@/lib/orders";
import { fulfilmentLabel, paymentLabel } from "@/lib/order-labels";

const filters = [
  { key: "active", label: "Active", statuses: ["new", "confirmed", "preparing", "ready", "out_for_delivery"] },
  { key: "delivered", label: "Completed", statuses: ["delivered"] },
  { key: "cancelled", label: "Cancelled", statuses: ["cancelled"] },
  { key: "all", label: "All", statuses: [] as string[] },
];

async function Orders({ searchParams }: { searchParams: Promise<{ f?: string }> }) {
  await connection();
  const user = await requireAdmin();
  const { f = "active" } = await searchParams;
  const filter = filters.find((x) => x.key === f) ?? filters[0];
  const orders = await listOrders(user.tenantId, { statuses: filter.statuses, limit: 200 });
  return (
    <>
      <PageTitle title="Orders">Every order placed on the website, newest first.</PageTitle>
      <div className="mb-6 flex flex-wrap gap-2">
        {filters.map((x) => (
          <Link
            key={x.key}
            href={`/admin/orders?f=${x.key}`}
            className={`rounded-full px-4 py-2 text-sm font-semibold ${x.key === filter.key ? "bg-maroon-600 text-cream-50" : "bg-white text-ink-700 ring-1 ring-cream-300"}`}
          >
            {x.label}
          </Link>
        ))}
      </div>
      <ul className="space-y-3 md:hidden">
        {orders.map((o) => (
          <li key={o.id}>
            <Link href={`/admin/orders/${o.id}`} className="block rounded-2xl bg-white p-4 shadow-soft ring-1 ring-maroon-900/5 active:bg-cream-50">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-maroon-700">{o.number}</p>
                  <p className="text-xs text-ink-500">{o.source === "pos" ? `Counter · ${fulfilmentLabel(o.fulfilment, o.tableLabel)}` : `For ${formatDateTime(o.scheduledFor)}`}</p>
                </div>
                <p className="font-semibold">{npr(o.total)}</p>
              </div>
              <p className="mt-2 text-sm">
                {o.customerName}
                {o.phone && <span className="text-ink-500"> · {o.phone}</span>}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge value={o.status} label={STATUS_LABELS[o.status]} />
                <Badge value={o.paymentStatus} label={`${paymentLabel(o.paymentMethod)} ${o.paymentStatus}`} />
              </div>
              {o.status === "cancelled" && <p className="mt-2 text-xs text-red-800">Reason: {o.cancelReason ?? "No reason recorded"}</p>}
            </Link>
          </li>
        ))}
        {orders.length === 0 && <li className="rounded-2xl bg-white p-8 text-center text-ink-500">No orders here yet.</li>}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-soft ring-1 ring-maroon-900/5 md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-cream-200 text-ink-500">
            <tr>
              {["Order", "Customer", "For", "Items", "Total", "Payment", "Status"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-200">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-cream-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-maroon-700 hover:underline">
                    {o.number}
                  </Link>
                  <p className="text-xs text-ink-500">{formatDateTime(o.createdAt)}</p>
                </td>
                <td className="px-4 py-3">
                  {o.customerName}
                  <p className="text-xs text-ink-500">{o.phone}</p>
                </td>
                <td className="px-4 py-3">{o.source === "pos" ? <span className="chip bg-cream-200 text-ink-700">Counter · {fulfilmentLabel(o.fulfilment, o.tableLabel)}</span> : formatDateTime(o.scheduledFor)}</td>
                <td className="px-4 py-3">{o.items.reduce((a, i) => a + i.quantity, 0)}</td>
                <td className="px-4 py-3 font-semibold">{npr(o.total)}</td>
                <td className="px-4 py-3">
                  <Badge value={o.paymentStatus} label={`${paymentLabel(o.paymentMethod)} ${o.paymentStatus}`} />
                </td>
                <td className="px-4 py-3">
                  <Badge value={o.status} label={STATUS_LABELS[o.status]} />
                  {o.status === "cancelled" && <p className="mt-1 max-w-56 text-xs text-red-800">{o.cancelReason ?? "No reason recorded"}</p>}
                </td>
              </tr>
            ))}
            {orders.length === 0 && (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-ink-500">
                  No orders here yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}

export default function Page(props: PageProps<"/admin/orders">) {
  return (
    <Suspense fallback={<Loading />}>
      <Orders searchParams={props.searchParams as Promise<{ f?: string }>} />
    </Suspense>
  );
}
