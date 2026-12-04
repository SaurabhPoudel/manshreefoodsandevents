import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { and, desc, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { Badge, Loading, PageTitle, Panel } from "@/components/admin/ui";
import { formatDateTime, npr, waLink } from "@/lib/format";
import { REGION } from "@/lib/region";
import { STATUS_LABELS } from "@/lib/orders";
import { saveCustomerNotes, unsubscribeCustomer } from "@/app/admin/actions";

async function Customer({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { id } = await params;
  const [c] = await db()
    .select()
    .from(s.customers)
    .where(and(eq(s.customers.id, id), eq(s.customers.tenantId, user.tenantId)));
  if (!c) notFound();
  const orders = await db()
    .select()
    .from(s.orders)
    .where(and(eq(s.orders.tenantId, user.tenantId), eq(s.orders.customerId, c.id)))
    .orderBy(desc(s.orders.createdAt))
    .limit(100);
  const avg = c.orderCount ? Math.round(c.totalSpent / c.orderCount) : 0;

  return (
    <>
      <PageTitle title={c.name}>
        <Link href="/admin/customers" className="text-maroon-600">
          Back to customers
        </Link>
      </PageTitle>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <Panel title={`Orders (${orders.length})`}>
          <ul className="divide-y divide-cream-200">
            {orders.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <Link href={`/admin/orders/${o.id}`} className="font-semibold text-maroon-700">
                    {o.number}
                  </Link>
                  <p className="text-xs text-ink-500">{formatDateTime(o.createdAt)}</p>
                  {o.status === "cancelled" && <p className="text-xs text-red-800">Cancelled: {o.cancelReason ?? "no reason"}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <Badge value={o.status} label={STATUS_LABELS[o.status]} />
                  <span className="font-semibold">{npr(o.total)}</span>
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        <div className="space-y-6">
          <Panel title="Contact">
            <p>
              <a href={`tel:+${REGION.phoneCountryCode}${c.phone}`} className="font-semibold text-maroon-700">
                {c.phone}
              </a>{" "}
              ·{" "}
              <a href={waLink(`${REGION.phoneCountryCode}${c.phone}`)} className="text-maroon-700">
                WhatsApp
              </a>
            </p>
            {c.email && <p className="text-sm text-ink-500">{c.email}</p>}
            {c.lastAddress && <p className="mt-2 text-sm">{c.lastAddress}</p>}
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
              <div>
                <dt className="text-ink-500">Orders</dt>
                <dd className="font-semibold">{c.orderCount}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Spent</dt>
                <dd className="font-semibold">{npr(c.totalSpent)}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Average order</dt>
                <dd className="font-semibold">{npr(avg)}</dd>
              </div>
              <div>
                <dt className="text-ink-500">Customer since</dt>
                <dd className="font-semibold">{formatDateTime(c.firstOrderAt) || "–"}</dd>
              </div>
            </dl>
          </Panel>
          <Panel title="Offers">
            {c.marketingOptIn ? (
              <>
                <p className="text-sm">
                  Subscribed {c.optInAt ? `on ${formatDateTime(c.optInAt)}` : ""} at checkout.
                </p>
                <form action={unsubscribeCustomer.bind(null, c.id)} className="mt-3">
                  <button className="btn-ghost text-sm">Unsubscribe (customer asked)</button>
                </form>
              </>
            ) : (
              <p className="text-sm text-ink-500">
                Not subscribed{c.optOutAt ? ` (unsubscribed ${formatDateTime(c.optOutAt)})` : ""}. Only the customer can subscribe, by ticking the box at checkout.
              </p>
            )}
          </Panel>
          <Panel title="Staff notes">
            <form action={saveCustomerNotes.bind(null, c.id)}>
              <textarea name="notes" rows={4} defaultValue={c.notes ?? ""} placeholder="e.g. prefers less spicy, gate code 12" className="input" />
              <button className="btn-primary mt-3">Save notes</button>
            </form>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function Page(props: PageProps<"/admin/customers/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <Customer params={props.params} />
    </Suspense>
  );
}
