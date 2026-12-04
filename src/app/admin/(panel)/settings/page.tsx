import { Suspense } from "react";
import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";
import { requireAdmin, MANAGERS } from "@/lib/auth";
import { parseSettings } from "@/lib/settings-schema";
import { Loading, PageTitle } from "@/components/admin/ui";
import { SettingsForm } from "@/components/admin/settings-form";
import { khaltiConfigured } from "@/lib/payments/khalti";
import { esewaConfigured } from "@/lib/payments/esewa";

async function Settings() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const [row] = await db().select().from(s.settings).where(eq(s.settings.tenantId, user.tenantId));
  return (
    <>
      <PageTitle title="Site settings">Everything here updates the live website as soon as you save.</PageTitle>
      <SettingsForm s={parseSettings(row?.data)} payments={{ khalti: khaltiConfigured(), esewa: esewaConfigured() }} />
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Settings />
    </Suspense>
  );
}
