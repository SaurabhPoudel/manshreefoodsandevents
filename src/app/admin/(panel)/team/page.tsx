import { Suspense } from "react";
import { asc, eq } from "drizzle-orm";
import { connection } from "next/server";
import { db, schema as s } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { Badge, Loading, PageTitle, Panel } from "@/components/admin/ui";
import { DeleteButton } from "@/components/admin/delete-button";
import { AddMemberForm, ChangePasswordForm } from "@/components/admin/team-forms";
import { removeMember } from "@/app/admin/actions";

async function Team() {
  await connection();
  const user = await requireAdmin();
  const members = await db()
    .select({ id: s.adminUsers.id, name: s.adminUsers.name, email: s.adminUsers.email, role: s.adminUsers.role })
    .from(s.adminUsers)
    .where(eq(s.adminUsers.tenantId, user.tenantId))
    .orderBy(asc(s.adminUsers.createdAt));
  return (
    <>
      <PageTitle title="Team">Who can sign in to this admin.</PageTitle>
      <div className="space-y-6">
        <Panel>
          <ul className="divide-y divide-cream-200">
            {members.map((m) => (
              <li key={m.id} className="flex items-center justify-between gap-4 py-3">
                <div>
                  <p className="font-semibold">
                    {m.name} {m.id === user.id && <span className="text-sm font-normal text-ink-500">(you)</span>}
                  </p>
                  <p className="text-sm text-ink-500">{m.email}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge value={m.role} />
                  {user.role === "owner" && m.id !== user.id && <DeleteButton label={m.name} onDelete={removeMember.bind(null, m.id)} />}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
        {user.role === "owner" && (
          <Panel title="Add a team member">
            <AddMemberForm />
          </Panel>
        )}
        <Panel title="Your password">
          <ChangePasswordForm />
        </Panel>
      </div>
    </>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Loading />}>
      <Team />
    </Suspense>
  );
}
