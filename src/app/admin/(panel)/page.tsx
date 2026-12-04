import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { ACTIVE_STATUSES, cancellationStats, dashboardStats, listOrders, prepSheet } from "@/lib/admin-data";
import { getSettings } from "@/lib/data";
import { newEventCount } from "@/lib/events";
import { formatDateTime } from "@/lib/format";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { OrderCard } from "@/components/admin/order-card";
import { LiveOrders } from "@/components/admin/live-orders";
import { npr } from "@/lib/format";

async function Dashboard() {
  await connection();
  const user = await requireAdmin();
  const now = new Date().getTime(); // request time; page is dynamic via connection()
  const [stats, active, prep, cancels, settings] = await Promise.all([
    dashboardStats(user.tenantId, now),
    listOrders(user.tenantId, { statuses: [...ACTIVE_STATUSES], limit: 60 }),
    prepSheet(user.tenantId),
    cancellationStats(user.tenantId, now),
    getSettings(),
  ]);
  const newEvents = user.role === "owner" || user.role === "manager" ? await newEventCount(user.tenantId) : 0;
  const newCount = active.filter((o) => o.status === "new").length;
  const byDay = Object.entries(
    prep.reduce<Record<string, typeof prep>>((acc, r) => {
      (acc[r.day ?? "Unscheduled"] ??= []).push(r);
      return acc;
    }, {}),
  );

  return (
    <>
      <PageTitle title={`Namaste, ${user.name.split(" ")[0]}`} actions={<LiveOrders newCount={newCount} />}>
        Live orders refresh automatically every 15 seconds.
      </PageTitle>
      {newEvents > 0 && (
        <Link href="/admin/events?view=requests" className="mb-6 flex items-center justify-between gap-3 rounded-2xl bg-brass-100 px-5 py-4 font-semibold text-ink-900 hover:bg-brass-200">
          {newEvents === 1 ? "1 new catering request is waiting for a quote" : `${newEvents} new catering requests are waiting for a quote`}
          <span className="text-maroon-700">Open</span>
        </Link>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Orders today", String(stats.today.count)],
          ["Sales today", npr(stats.today.revenue)],
          ["Orders this week", String(stats.week.count)],
          ["Sales this week", npr(stats.week.revenue)],
        ].map(([label, value]) => (
          <Panel key={label}>
            <p className="text-sm text-ink-500">{label}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{value}</p>
          </Panel>
        ))}
      </div>

      <div className="mt-8 grid gap-8 xl:grid-cols-[1fr_340px] [&>*]:min-w-0">
        <div>
          <h2 className="mb-4 font-display text-2xl font-semibold text-maroon-800">
            Active orders <span className="text-base text-ink-500">({active.length})</span>
          </h2>
          {active.length === 0 ? (
            <Panel>
              <p className="text-ink-500">No active orders right now. New orders appear here automatically.</p>
            </Panel>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {active.map((o) => (
                <OrderCard key={o.id} order={o} reasons={settings.ordering.cancelReasons} />
              ))}
            </div>
          )}
        </div>
        <div className="space-y-6">
          <Panel title="Prep sheet">
            {byDay.length === 0 ? (
              <p className="text-sm text-ink-500">Nothing to cook yet.</p>
            ) : (
              byDay.map(([day, rows]) => (
                <div key={day} className="mb-4 last:mb-0">
                  <p className="eyebrow mb-2">{day}</p>
                  <ul className="space-y-1 text-sm">
                    {rows.map((r) => (
                      <li key={`${r.name}-${r.variant}`} className="flex justify-between">
                        <span>
                          {r.name}
                          {r.variant && <span className="text-ink-500"> ({r.variant})</span>}
                        </span>
                        <span className="font-semibold">× {r.qty}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))
            )}
          </Panel>
          <Panel title={`Cancellations, last ${cancels.days} days`}>
            <div className="flex items-end gap-6">
              <div>
                <p className="font-display text-3xl font-semibold text-maroon-800">{cancels.cancelled}</p>
                <p className="text-xs text-ink-500">of {cancels.all} orders ({Math.round(cancels.rate * 100)}%)</p>
              </div>
              <div>
                <p className="font-display text-xl font-semibold text-ink-700">{npr(cancels.lost)}</p>
                <p className="text-xs text-ink-500">in cancelled orders</p>
              </div>
            </div>
            {cancels.reasons.length > 0 && (
              <ul className="mt-4 space-y-1.5 text-sm">
                {cancels.reasons.map((r) => (
                  <li key={r.reason ?? "none"} className="flex justify-between gap-3">
                    <span className="min-w-0 truncate">{r.reason ?? "No reason recorded"}</span>
                    <span className="font-semibold">{r.count}</span>
                  </li>
                ))}
              </ul>
            )}
            {cancels.recent.length > 0 && (
              <ul className="mt-4 space-y-2 border-t border-cream-200 pt-3 text-xs text-ink-500">
                {cancels.recent.map((o) => (
                  <li key={o.id}>
                    <Link href={`/admin/orders/${o.id}`} className="font-semibold text-maroon-700">
                      {o.number}
                    </Link>{" "}
                    · {o.customerName} · {formatDateTime(o.cancelledAt)}
                    {o.cancelledBy ? ` · by ${o.cancelledBy}` : ""}
                    <br />
                    <span className="text-ink-700">{o.cancelReason ?? "No reason recorded"}</span>
                  </li>
                ))}
              </ul>
            )}
            <Link href="/admin/orders?f=cancelled" className="mt-4 inline-block text-sm font-semibold text-maroon-600">
              All cancelled orders →
            </Link>
          </Panel>
          <Panel title="Top dishes this week">
            {stats.top.length === 0 ? (
              <p className="text-sm text-ink-500">No orders yet this week.</p>
            ) : (
              <ol className="space-y-2 text-sm">
                {stats.top.map((t, i) => (
                  <li key={t.name} className="flex justify-between">
                    <span>
                      {i + 1}. {t.name}
                    </span>
                    <span className="font-semibold">{t.qty}</span>
                  </li>
                ))}
              </ol>
            )}
            <Link href="/admin/orders" className="mt-4 inline-block text-sm font-semibold text-maroon-600">
              All orders →
            </Link>
          </Panel>
        </div>
      </div>
    </>
  );
}

export default function AdminHome() {
  return (
    <Suspense fallback={<Loading />}>
      <Dashboard />
    </Suspense>
  );
}
