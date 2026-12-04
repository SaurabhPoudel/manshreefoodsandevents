import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getSettings } from "@/lib/data";
import { Loading, PageTitle } from "@/components/admin/ui";
import { PrinterSetup } from "@/components/admin/printer-setup";

export const metadata: Metadata = { title: "Printer" };

async function Setup() {
  await connection();
  const user = await requireAdmin();
  const { brand } = await getSettings();
  return <PrinterSetup shopName={brand.name} role={user.role} />;
}

export default function PrinterPage() {
  return (
    <>
      <PageTitle title="Printer">Set up the receipt or kitchen printer on this device. Each tablet or computer keeps its own printer settings.</PageTitle>
      <Suspense fallback={<Loading />}>
        <Setup />
      </Suspense>
    </>
  );
}
