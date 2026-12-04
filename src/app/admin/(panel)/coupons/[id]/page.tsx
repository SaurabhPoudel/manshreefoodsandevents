import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/db";
import { MANAGERS, requireAdmin } from "@/lib/auth";
import { dayToInput } from "@/lib/finance";
import { REGION } from "@/lib/region";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { CouponForm } from "@/components/admin/coupon-form";

export const metadata: Metadata = { title: "Edit promo code" };

async function Edit({ params }: PageProps<"/admin/coupons/[id]">) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { id } = await params;
  const [c] = await db()
    .select()
    .from(s.coupons)
    .where(and(eq(s.coupons.tenantId, user.tenantId), eq(s.coupons.id, id)));
  if (!c) notFound();
  return (
    <Panel>
      <CouponForm
        currency={REGION.currencyCode}
        values={{
          id: c.id,
          code: c.code,
          description: c.description ?? "",
          kind: c.kind,
          value: c.kind === "free_delivery" ? null : c.value,
          minOrder: c.minOrder,
          maxDiscount: c.maxDiscount,
          startsAt: c.startsAt ? dayToInput(c.startsAt) : "",
          endsAt: c.endsAt ? dayToInput(c.endsAt) : "",
          usageLimit: c.usageLimit,
          perCustomerLimit: c.perCustomerLimit,
          firstOrderOnly: c.firstOrderOnly,
          channel: c.channel,
          isPublic: c.isPublic,
          active: c.active,
        }}
      />
    </Panel>
  );
}

export default function EditCouponPage(props: PageProps<"/admin/coupons/[id]">) {
  return (
    <>
      <PageTitle title="Edit promo code">
        <Link href="/admin/coupons" className="text-maroon-600">
          Back to promo codes
        </Link>
      </PageTitle>
      <Suspense fallback={<Loading />}>
        <Edit {...props} />
      </Suspense>
    </>
  );
}
