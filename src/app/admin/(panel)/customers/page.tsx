import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Download, Search } from "lucide-react";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { CUSTOMER_SEGMENTS, customerStats, listCustomers, type CustomerSegment } from "@/lib/admin-data";
import { Badge, Loading, PageTitle, Panel } from "@/components/admin/ui";
import { formatDateTime, npr } from "@/lib/format";

type Search = { segment?: string; q?: string };

async function Customers({ searchParams }: { searchParams: Promise<Search> }) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { segment = "all", q = "" } = await searchParams;
  const seg = (segment in CUSTOMER_SEGMENTS ? segment : "all") as CustomerSegment;
  const [stats, customers] = await Promise.all([customerStats(user.tenantId), listCustomers(user.tenantId, { segment: seg, q })]);
  const qs = (extra: Record<string, string>) => new URLSearchParams({ segment: seg, ...(q ? { q } : {}), ...extra }).toString();

  return (
    <>
      <PageTitle
        title="Customers"
        actions={
          <div className="flex flex-wrap gap-2">
            <a href={`/admin/customers-export?${qs({ marketing: "1" })}`} className="btn-primary">
              <Download className="h-4 w-4" /> Export for marketing
            </a>
            <a href={`/admin/customers-export?${qs({})}`} className="btn-ghost">
              Export all
            </a>
          </div>
        }
      >
        Everyone who has ordered, saved automatically at checkout. Marketing exports only include people who ticked the offers box, each with their own
        unsubscribe link.
      </PageTitle>

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Customers", stats.total],
          ["Subscribed to offers", stats.subscribed],
          ["Ordered more than once", stats.repeat],
          ["Not ordered in 30+ days", stats.lapsed],
        ].map(([label, value]) => (
          <Panel key={label}>
            <p className="text-sm text-ink-500">{label}</p>
            <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{value}</p>
          </Panel>
        ))}
      </div>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(CUSTOMER_SEGMENTS) as CustomerSegment[]).map((k) => (
            <Link
              key={k}
              href={`/admin/customers?${new URLSearchParams({ segment: k, ...(q ? { q } : {}) })}`}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${k === seg ? "bg-maroon-600 text-cream-50" : "bg-white text-ink-700 ring-1 ring-cream-300"}`}
            >
              {CUSTOMER_SEGMENTS[k]}
            </Link>
          ))}
        </div>
        <form className="relative w-full lg:w-72">
          <input type="hidden" name="segment" value={seg} />
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
          <input name="q" defaultValue={q} placeholder="Name, phone or email" className="input py-2 pl-9" aria-label="Search customers" />
        </form>
      </div>

      <ul className="space-y-3 md:hidden">
        {customers.map((c) => (
          <li key={c.id}>
            <Link href={`/admin/customers/${c.id}`} className="block rounded-2xl bg-white p-4 shadow-soft ring-1 ring-maroon-900/5">
              <div className="flex justify-between gap-3">
                <p className="font-semibold">{c.name}</p>
                <p className="font-semibold">{npr(c.totalSpent)}</p>
              </div>
              <p className="text-sm text-ink-500">
                {c.phone} · {c.orderCount} orders
              </p>
              <p className="mt-1 text-xs text-ink-500">Last order {formatDateTime(c.lastOrderAt) || "none yet"}</p>
              {c.marketingOptIn && <Badge value="confirmed" label="Subscribed" />}
            </Link>
          </li>
        ))}
      </ul>
      <div className="hidden overflow-x-auto rounded-2xl bg-white shadow-soft ring-1 ring-maroon-900/5 md:block">
        <table className="w-full min-w-[760px] text-left text-sm">
          <thead className="border-b border-cream-200 text-ink-500">
            <tr>
              {["Customer", "Email", "Orders", "Spent", "Last order", "Offers"].map((h) => (
                <th key={h} className="px-4 py-3 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-cream-200">
            {customers.map((c) => (
              <tr key={c.id} className="hover:bg-cream-50">
                <td className="px-4 py-3">
                  <Link href={`/admin/customers/${c.id}`} className="font-semibold text-maroon-700 hover:underline">
                    {c.name}
                  </Link>
                  <p className="text-xs text-ink-500">{c.phone}</p>
                </td>
                <td className="px-4 py-3 text-ink-700">{c.email ?? ""}</td>
                <td className="px-4 py-3">{c.orderCount}</td>
                <td className="px-4 py-3 font-semibold">{npr(c.totalSpent)}</td>
                <td className="px-4 py-3">{formatDateTime(c.lastOrderAt)}</td>
                <td className="px-4 py-3">{c.marketingOptIn ? <Badge value="confirmed" label="Subscribed" /> : <span className="text-ink-500">No</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {customers.length === 0 && <p className="mt-6 text-center text-ink-500">No customers here yet.</p>}
    </>
  );
}

export default function Page(props: PageProps<"/admin/customers">) {
  return (
    <Suspense fallback={<Loading />}>
      <Customers searchParams={props.searchParams as Promise<Search>} />
    </Suspense>
  );
}
