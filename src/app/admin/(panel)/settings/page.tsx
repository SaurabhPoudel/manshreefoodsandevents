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
import { telegramConfigured } from "@/lib/notify";
import { TestAlertButton } from "@/components/admin/test-alert";
import { Panel } from "@/components/admin/ui";

async function Settings() {
  await connection();
  const user = await requireAdmin(MANAGERS);
  const [row] = await db().select().from(s.settings).where(eq(s.settings.tenantId, user.tenantId));
  return (
    <>
      <PageTitle title="Site settings">Everything here updates the live website as soon as you save.</PageTitle>
      <div className="mb-6">
        <Panel title="New-order alerts (Telegram)">
          <p className="mb-4 text-sm text-ink-500">
            Every new cash order and every paid online order is posted to the kitchen&apos;s Telegram group. For a screen in the kitchen,
            open <a href="/admin/kitchen" className="font-semibold text-maroon-700 underline">Kitchen screen</a> on a phone or tablet.
          </p>
          <TestAlertButton configured={telegramConfigured()} />
        </Panel>
      </div>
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
