import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { adminMenu } from "@/lib/admin-data";
import { Loading, PageTitle } from "@/components/admin/ui";
import { DishForm } from "@/components/admin/dish-form";

async function NewDish() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const { categories } = await adminMenu(user.tenantId);
  return (
    <>
      <PageTitle title="Add a dish" />
      <DishForm categories={categories} />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <NewDish />
    </Suspense>
  );
}
