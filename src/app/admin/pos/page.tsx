import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { COUNTER, requireAdmin } from "@/lib/auth";
import { listOrders } from "@/lib/admin-data";
import { getMenu, getSettings } from "@/lib/data";
import { PosScreen, type OpenBill } from "@/components/admin/pos-screen";

export const metadata: Metadata = { title: "Counter", robots: { index: false } };

async function Screen() {
  await connection();
  const user = await requireAdmin(COUNTER);
  const [menu, settings, open] = await Promise.all([getMenu(), getSettings(), listOrders(user.tenantId, { openCounterBills: true, limit: 60 })]);
  const bills: OpenBill[] = open.map((o) => ({
    id: o.id,
    number: o.number,
    table: o.tableLabel,
    name: o.customerName,
    total: o.total,
    createdAt: o.createdAt.toISOString(),
    items: o.items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity })),
  }));
  return (
    <PosScreen
      categories={menu.categories}
      items={menu.items}
      bills={bills}
      pos={settings.pos}
      brandName={settings.brand.shortName}
      staffName={user.name}
      canManage={user.role === "owner" || user.role === "manager"}
      loyalty={settings.loyalty}
    />
  );
}

export default function PosPage() {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-cream-100 text-ink-500">Opening the counter…</div>}>
      <Screen />
    </Suspense>
  );
}
