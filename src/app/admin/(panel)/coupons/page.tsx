import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Pencil } from "lucide-react";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { listCoupons } from "@/lib/coupons";
import { couponLabel } from "@/lib/coupon-math";
import { formatDateTime, npr } from "@/lib/format";
import { REGION } from "@/lib/region";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { CouponForm, NEW_COUPON } from "@/components/admin/coupon-form";
import { DeleteButton } from "@/components/admin/delete-button";
import { CouponToggle } from "@/components/admin/coupon-toggle";
import { deleteCoupon } from "@/app/admin/coupons/actions";

export const metadata: Metadata = { title: "Promo codes" };

async function Coupons({ searchParams }: PageProps<"/admin/coupons">) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const [coupons, sp] = await Promise.all([listCoupons(user.tenantId), searchParams]);
  const now = new Date();
  return (
    <>
      {sp.saved && <p className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-leaf-600">Saved.</p>}
      <Panel title="New promo code" className="mb-6">
        <CouponForm values={NEW_COUPON} currency={REGION.currencyCode} />
      </Panel>
      {coupons.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-cream-300 p-8 text-center text-ink-500">No promo codes yet.</p>
      ) : (
        <ul className="space-y-3">
          {coupons.map((c) => {
            const expired = c.endsAt && c.endsAt < now;
            const usedUp = c.usageLimit != null && c.usedCount >= c.usageLimit;
            const status = !c.active ? "Off" : expired ? "Expired" : usedUp ? "Used up" : c.startsAt && c.startsAt > now ? "Scheduled" : "Live";
            return (
              <li key={c.id} className="card flex flex-wrap items-start gap-4 p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="rounded-lg bg-ink-900 px-2.5 py-1 font-mono text-sm font-bold tracking-wide text-cream-50">{c.code}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status === "Live" ? "bg-green-50 text-leaf-600" : "bg-cream-200 text-ink-500"}`}
                    >
                      {status}
                    </span>
                    {c.isPublic && <span className="rounded-full bg-brass-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">On checkout</span>}
                  </p>
                  <p className="mt-2 font-semibold text-ink-900">{couponLabel(c, npr)}</p>
                  {c.description && <p className="text-sm text-ink-500">{c.description}</p>}
                  <p className="mt-1 text-xs text-ink-500">
                    {c.channel === "all" ? "Website and counter" : c.channel === "online" ? "Website only" : "Counter only"}
                    {c.firstOrderOnly ? " · first order only" : ""}
                    {c.perCustomerLimit ? ` · ${c.perCustomerLimit} per customer` : ""}
                    {c.startsAt ? ` · from ${formatDateTime(c.startsAt)}` : ""}
                    {c.endsAt ? ` · until ${formatDateTime(c.endsAt)}` : ""}
                  </p>
                </div>
                <div className="text-right text-sm">
                  <p className="font-semibold text-ink-900">
                    Used {c.usedCount}
                    {c.usageLimit != null ? ` of ${c.usageLimit}` : ""}
                  </p>
                  <p className="text-ink-500">
                    {c.orders} orders · {npr(c.revenue)} sales
                  </p>
                  <p className="text-ink-500">{npr(c.discountGiven)} given in discounts</p>
                </div>
                <div className="flex w-full items-center justify-end gap-1 sm:w-auto">
                  <CouponToggle id={c.id} active={c.active} />
                  <Link href={`/admin/coupons/${c.id}`} className="flex items-center gap-1 rounded-xl px-3 py-2 text-sm font-semibold text-maroon-700 hover:bg-cream-100">
                    <Pencil className="h-3.5 w-3.5" /> Edit
                  </Link>
                  <DeleteButton label={c.code} onDelete={deleteCoupon.bind(null, c.id)} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default function CouponsPage(props: PageProps<"/admin/coupons">) {
  return (
    <>
      <PageTitle title="Promo codes">Discount codes for the website and the counter. Codes that were used are switched off instead of deleted.</PageTitle>
      <Suspense fallback={<Loading />}>
        <Coupons {...props} />
      </Suspense>
    </>
  );
}
