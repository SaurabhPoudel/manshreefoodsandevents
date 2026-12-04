import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { adminMenu } from "@/lib/admin-data";
import { Loading, PageTitle, Panel } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { deleteCategory, saveCategory } from "@/app/admin/actions";

type Cat = { id: string; name: string; nameNe: string | null; slug: string; description: string | null; sort: number; active: boolean };

function CategoryRow({ c }: { c?: Cat }) {
  return (
    <form action={saveCategory} className="grid gap-3 md:grid-cols-[1.2fr_1fr_1fr_80px_auto_auto] md:items-end">
      <input type="hidden" name="id" value={c?.id ?? ""} />
      <label>
        <span className="label">Name</span>
        <input name="name" defaultValue={c?.name} required className="input" />
      </label>
      <label>
        <span className="label">Nepali name</span>
        <input name="nameNe" defaultValue={c?.nameNe ?? ""} className="input font-nepali" />
      </label>
      <label>
        <span className="label">Web anchor</span>
        <input name="slug" defaultValue={c?.slug} className="input" placeholder="auto" />
      </label>
      <label>
        <span className="label">Order</span>
        <input name="sort" type="number" defaultValue={c?.sort ?? 0} className="input" />
      </label>
      <label className="flex items-center gap-2 pb-3 text-sm">
        <input type="checkbox" name="active" defaultChecked={c?.active ?? true} className="h-5 w-5 accent-maroon-600" /> Shown
      </label>
      <div className="flex gap-1">
        <button className="btn-primary px-4 py-2.5">{c ? "Save" : "Add"}</button>
        {c && <DeleteButton label={c.name} onDelete={deleteCategory.bind(null, c.id)} />}
      </div>
      <label className="md:col-span-6">
        <span className="label">Description</span>
        <input name="description" defaultValue={c?.description ?? ""} className="input" />
      </label>
    </form>
  );
}

async function Categories() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { categories } = await adminMenu(user.tenantId);
  return (
    <>
      <PageTitle title="Categories">Sections of the menu, in the order customers see them.</PageTitle>
      <div className="space-y-4">
        {categories.map((c) => (
          <Panel key={c.id}>
            <CategoryRow c={c} />
          </Panel>
        ))}
        <Panel title="Add a category">
          <CategoryRow />
        </Panel>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Categories />
    </Suspense>
  );
}
