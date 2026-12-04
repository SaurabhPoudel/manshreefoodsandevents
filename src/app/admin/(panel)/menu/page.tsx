import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import { Plus } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { adminMenu } from "@/lib/admin-data";
import { Loading, PageTitle } from "@/components/admin/ui";
import { DishToggles } from "@/components/admin/dish-toggles";
import { npr } from "@/lib/format";

async function Menu({ searchParams }: { searchParams: Promise<{ saved?: string }> }) {
  await connection();
  const user = await requireAdmin();
  const [{ categories, items }, sp] = await Promise.all([adminMenu(user.tenantId), searchParams]);
  const groups = [...categories.map((c) => ({ id: c.id, name: c.name })), { id: null, name: "No category" }];
  return (
    <>
      <PageTitle
        title="Menu"
        actions={
          <Link href="/admin/menu/new" className="btn-primary">
            <Plus className="h-4 w-4" /> Add dish
          </Link>
        }
      >
        Changes appear on the website right away. Switch off &ldquo;Available&rdquo; when a dish sells out.
      </PageTitle>
      {sp.saved && <p className="mb-6 rounded-xl bg-green-50 px-4 py-3 text-sm text-leaf-600">Dish saved.</p>}
      <div className="space-y-8">
        {groups.map((g) => {
          const dishes = items.filter((i) => i.categoryId === g.id);
          if (!dishes.length) return null;
          return (
            <section key={g.id ?? "none"}>
              <h2 className="mb-3 font-display text-xl font-semibold text-maroon-800">{g.name}</h2>
              <ul className="divide-y divide-cream-200 overflow-hidden rounded-2xl bg-white shadow-soft ring-1 ring-maroon-900/5">
                {dishes.map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
                    {d.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={d.imageUrl} alt="" className="h-14 w-14 rounded-xl object-cover" />
                    ) : (
                      <span className="grid h-14 w-14 place-items-center rounded-xl bg-maroon-100 font-display text-lg text-maroon-700">{d.name[0]}</span>
                    )}
                    <div className="min-w-48 flex-1">
                      <Link href={`/admin/menu/${d.id}`} className="font-semibold text-ink-900 hover:text-maroon-600">
                        {d.name}
                      </Link>
                      <p className="text-sm text-ink-500">
                        {npr(d.price)} / {d.unit}
                        {d.variants.length > 0 && ` · ${d.variants.length} portions`}
                      </p>
                    </div>
                    <DishToggles id={d.id} isAvailable={d.isAvailable} isBestseller={d.isBestseller} />
                    <Link href={`/admin/menu/${d.id}`} className="btn-ghost px-4 py-2">
                      Edit
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </>
  );
}

export default function Page(props: PageProps<"/admin/menu">) {
  return (
    <Suspense fallback={<Loading />}>
      <Menu searchParams={props.searchParams as Promise<{ saved?: string }>} />
    </Suspense>
  );
}
