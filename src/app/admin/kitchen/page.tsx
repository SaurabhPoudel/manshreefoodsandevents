import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { kitchenOrders } from "@/lib/admin-data";
import { getSettings } from "@/lib/data";
import { KitchenBoard, type KitchenOrder } from "@/components/admin/kitchen-board";

export const metadata: Metadata = { title: "Kitchen screen", robots: { index: false } };

async function Board() {
  await connection();
  const user = await requireAdmin();
  const [orders, settings] = await Promise.all([kitchenOrders(user.tenantId), getSettings()]);
  const data: KitchenOrder[] = orders.map((o) => ({
    id: o.id,
    number: o.number,
    status: o.status,
    fulfilment: o.fulfilment,
    tableLabel: o.tableLabel,
    source: o.source,
    customerName: o.customerName,
    phone: o.phone,
    address: o.address,
    zoneName: o.zoneName,
    notes: o.notes,
    total: o.total,
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    createdAt: o.createdAt.toISOString(),
    scheduledFor: o.scheduledFor?.toISOString() ?? null,
    items: o.items.map((i) => ({ name: i.name, variant: i.variant, quantity: i.quantity })),
  }));
  return <KitchenBoard orders={data} canLeave={user.role !== "kitchen"} reasons={settings.ordering.cancelReasons} />;
}

export default function KitchenPage() {
  return (
    <Suspense fallback={<div className="grid min-h-dvh place-items-center bg-ink-900 text-cream-100">Loading kitchen screen…</div>}>
      <Board />
    </Suspense>
  );
}
