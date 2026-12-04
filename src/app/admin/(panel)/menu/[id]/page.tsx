import { Suspense } from "react";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { adminMenu } from "@/lib/admin-data";
import { Loading, PageTitle } from "@/components/admin/ui";
import { DishForm } from "@/components/admin/dish-form";

async function EditDish({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const [{ id }, { categories, items }] = await Promise.all([params, adminMenu(user.tenantId)]);
  const dish = items.find((d) => d.id === id);
  if (!dish) notFound();
  return (
    <>
      <PageTitle title={`Edit ${dish.name}`} />
      <DishForm dish={dish} categories={categories} />
    </>
  );
}

export default function Page(props: PageProps<"/admin/menu/[id]">) {
  return (
    <Suspense fallback={<Loading />}>
      <EditDish params={props.params} />
    </Suspense>
  );
}
