import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { ChevronLeft, ChevronRight, Download, Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { monthKey, monthRange, profitAndLoss } from "@/lib/finance";
import { npr } from "@/lib/format";
import { paymentLabel, vatBreakdown } from "@/lib/order-labels";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";

export const metadata = { title: "Finance" };

const dayLabel = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

async function Finance({ searchParams }: PageProps<"/admin/finance">) {
  await connection();
  const user = await requireAdmin(["owner"]);
  const sp = await searchParams;
  const now = new Date().getTime();
  const m = typeof sp.m === "string" && /^\d{4}-\d{2}$/.test(sp.m) ? sp.m : monthKey(now);
  const range = monthRange(m);
  const [pl, settings] = await Promise.all([profitAndLoss(user.tenantId, range.start, range.end), getSettings()]);
  const { billing } = settings;
  const outputVat = billing.vatRegistered ? vatBreakdown(pl.income, billing.vatRate).vat : 0;
  const maxCat = Math.max(1, ...pl.byCategory.map((c) => c.total));
  const isFuture = m > monthKey(now);

  return (
    <>
      <PageTitle
        title="Profit and loss"
        actions={
          <div className="flex flex-wrap gap-2">
            <Link href={`/admin/finance/expenses?m=${m}`} className="btn-primary px-4 py-2">
              <Plus className="h-4 w-4" /> Add purchase bill
            </Link>
          </div>
        }
      >
        Owner only. Sales count when paid (cash on delivery when delivered). Expenses are the bills you add.
      </PageTitle>

      <div className="mb-6 flex items-center gap-2">
        <Link href={`/admin/finance?m=${range.prev}`} className="rounded-lg bg-white p-2 ring-1 ring-cream-300" aria-label="Previous month">
          <ChevronLeft className="h-5 w-5" />
        </Link>
        <p className="min-w-44 text-center font-display text-xl font-semibold text-maroon-800">{range.label}</p>
        {!isFuture && (
          <Link href={`/admin/finance?m=${range.next}`} className="rounded-lg bg-white p-2 ring-1 ring-cream-300" aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </Link>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Panel>
          <p className="text-sm text-ink-500">Sales</p>
          <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{npr(pl.income)}</p>
          <p className="mt-1 text-xs text-ink-500">
            {pl.sales.count} paid orders{pl.events.count > 0 ? ` · ${npr(pl.events.total)} catering` : ""}
          </p>
        </Panel>
        <Panel>
          <p className="text-sm text-ink-500">Expenses</p>
          <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{npr(pl.expenses.total)}</p>
          <p className="mt-1 text-xs text-ink-500">{pl.byCategory.reduce((a, c) => a + c.count, 0)} bills</p>
        </Panel>
        <Panel>
          <p className="text-sm text-ink-500">{pl.profit >= 0 ? "Profit" : "Loss"}</p>
          <p className={`mt-1 font-display text-3xl font-semibold ${pl.profit >= 0 ? "text-leaf-600" : "text-red-700"}`}>{npr(Math.abs(pl.profit))}</p>
          <p className="mt-1 text-xs text-ink-500">{pl.margin === null ? "No sales yet" : `${pl.margin}% of sales`}</p>
        </Panel>
        <Panel>
          <p className="text-sm text-ink-500">Not yet collected</p>
          <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{npr(pl.outstanding.total)}</p>
          <p className="mt-1 text-xs text-ink-500">
            {pl.outstanding.count} unpaid cash/counter orders{pl.expenses.owed > 0 ? ` · you owe suppliers ${npr(pl.expenses.owed)}` : ""}
          </p>
        </Panel>
      </div>

      <div className="mt-8 grid gap-6 xl:grid-cols-2 [&>*]:min-w-0">
        <Panel title="Where sales came from">
          {pl.bySource.length === 0 && pl.events.count === 0 ? (
            <p className="text-sm text-ink-500">No paid sales this month yet.</p>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-cream-200">
                {pl.bySource.map((r) => (
                  <tr key={`${r.source}-${r.method}`}>
                    <td className="py-2">
                      {r.source === "pos" ? "Counter" : "Online"} · {paymentLabel(r.method)}
                    </td>
                    <td className="py-2 text-right text-ink-500">{r.count}</td>
                    <td className="py-2 text-right font-semibold whitespace-nowrap">{npr(r.total)}</td>
                  </tr>
                ))}
                {pl.events.count > 0 && (
                  <tr>
                    <td className="py-2">Catering &amp; events (advances and payments)</td>
                    <td className="py-2 text-right text-ink-500">{pl.events.count}</td>
                    <td className="py-2 text-right font-semibold whitespace-nowrap">{npr(pl.events.total)}</td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
          <dl className="mt-4 space-y-1 border-t border-cream-200 pt-3 text-sm text-ink-500">
            <div className="flex justify-between">
              <dt>Delivery fees collected</dt>
              <dd>{npr(pl.sales.delivery)}</dd>
            </div>
            <div className="flex justify-between">
              <dt>Discounts given</dt>
              <dd>{npr(pl.sales.discount)}</dd>
            </div>
            {pl.refunds.total > 0 && (
              <div className="flex justify-between text-maroon-700">
                <dt>Refunds given ({pl.refunds.count}), taken off sales</dt>
                <dd>-{npr(pl.refunds.total)}</dd>
              </div>
            )}
          </dl>
        </Panel>

        <Panel title="Where money went">
          {pl.byCategory.length === 0 ? (
            <p className="text-sm text-ink-500">
              No expenses yet.{" "}
              <Link href={`/admin/finance/expenses?m=${m}`} className="font-semibold text-maroon-600">
                Add your first purchase bill
              </Link>
              .
            </p>
          ) : (
            <ul className="space-y-3">
              {pl.byCategory.map((c) => (
                <li key={c.category}>
                  <div className="flex justify-between gap-3 text-sm">
                    <Link href={`/admin/finance/expenses?m=${m}&c=${encodeURIComponent(c.category)}`} className="hover:text-maroon-600">
                      {c.category} <span className="text-ink-500">({c.count})</span>
                    </Link>
                    <span className="font-semibold whitespace-nowrap">{npr(c.total)}</span>
                  </div>
                  <div className="mt-1 h-2 rounded-full bg-cream-200">
                    <div className="h-2 rounded-full bg-brass-500" style={{ width: `${Math.max(2, (c.total / maxCat) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>

        {billing.vatRegistered && (
          <Panel title="VAT this month">
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between">
                <dt>VAT in your sales ({billing.vatRate}%)</dt>
                <dd>{npr(Math.round(outputVat))}</dd>
              </div>
              <div className="flex justify-between">
                <dt>VAT on purchase bills</dt>
                <dd>{npr(pl.expenses.vat)}</dd>
              </div>
              <div className="flex justify-between border-t border-cream-200 pt-2 font-semibold">
                <dt>Estimated VAT to pay</dt>
                <dd>{npr(Math.max(0, Math.round(outputVat - pl.expenses.vat)))}</dd>
              </div>
            </dl>
            <p className="mt-3 text-xs text-ink-500">An estimate to plan with. Your accountant files the actual return.</p>
          </Panel>
        )}

        <Panel title="For your accountant">
          <p className="text-sm text-ink-500">Spreadsheets for {range.label}, with bill numbers, VAT and payment methods.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <a href={`/admin/finance/export?kind=sales&m=${m}`} className="btn-ghost px-4 py-2">
              <Download className="h-4 w-4" /> Sales (CSV)
            </a>
            <a href={`/admin/finance/export?kind=expenses&m=${m}`} className="btn-ghost px-4 py-2">
              <Download className="h-4 w-4" /> Expenses (CSV)
            </a>
          </div>
        </Panel>
      </div>

      <Panel title="Day by day" className="mt-6">
        {pl.days.length === 0 ? (
          <p className="text-sm text-ink-500">Nothing recorded this month yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-sm">
              <thead className="text-left text-ink-500">
                <tr>
                  <th className="py-2 font-medium">Day</th>
                  <th className="py-2 text-right font-medium">Orders</th>
                  <th className="py-2 text-right font-medium">Sales</th>
                  <th className="py-2 text-right font-medium">Expenses</th>
                  <th className="py-2 text-right font-medium">Difference</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-cream-200">
                {pl.days.map((d) => (
                  <tr key={d.day}>
                    <td className="py-2">{dayLabel(d.day)}</td>
                    <td className="py-2 text-right text-ink-500">{d.orders}</td>
                    <td className="py-2 text-right">{npr(d.sales)}</td>
                    <td className="py-2 text-right">{npr(d.expenses)}</td>
                    <td className={`py-2 text-right font-semibold ${d.sales - d.expenses >= 0 ? "text-leaf-600" : "text-red-700"}`}>{npr(d.sales - d.expenses)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </>
  );
}

export default function FinancePage(props: PageProps<"/admin/finance">) {
  return (
    <Suspense fallback={<Loading />}>
      <Finance {...props} />
    </Suspense>
  );
}
