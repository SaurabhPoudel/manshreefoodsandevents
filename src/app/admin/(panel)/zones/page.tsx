import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteZone, saveZone } from "@/app/admin/actions";

type Zone = typeof s.deliveryZones.$inferSelect;

function ZoneRow({ z }: { z?: Zone }) {
  return (
    <form action={saveZone} className="grid gap-3 sm:grid-cols-[1.5fr_1fr_1fr_80px_auto_auto] sm:items-end">
      <input type="hidden" name="id" value={z?.id ?? ""} />
      <label>
        <span className="label">Area</span>
        <input name="name" defaultValue={z?.name} required className="input" />
      </label>
      <label>
        <span className="label">Fee (Rs)</span>
        <input name="fee" type="number" min={0} defaultValue={z?.fee ?? 0} className="input" />
      </label>
      <label>
        <span className="label">Min order (Rs)</span>
        <input name="minOrder" type="number" min={0} defaultValue={z?.minOrder ?? 0} className="input" />
      </label>
      <label>
        <span className="label">Order</span>
        <input name="sort" type="number" defaultValue={z?.sort ?? 0} className="input" />
      </label>
      <label className="flex items-center gap-2 pb-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={z?.active ?? true} className="h-5 w-5 accent-maroon-600" /> On
      </label>
      <div className="flex gap-1">
        <button className="btn-primary px-4 py-2.5">{z ? "Save" : "Add"}</button>
        {z && <DeleteButton label={z.name} onDelete={deleteZone.bind(null, z.id)} />}
      </div>
    </form>
  );
}

async function Zones() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const zones = await db().select().from(s.deliveryZones).where(eq(s.deliveryZones.tenantId, user.tenantId)).orderBy(asc(s.deliveryZones.sort));
  return (
    <>
      <PageTitle title="Delivery areas">Customers pick one of these at checkout. The fee is added to their order.</PageTitle>
      <div className="space-y-4">
        {zones.map((z) => (
          <Panel key={z.id}>
            <ZoneRow z={z} />
          </Panel>
        ))}
        <Panel title="Add an area">
          <ZoneRow />
        </Panel>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Zones />
    </Suspense>
  );
}
