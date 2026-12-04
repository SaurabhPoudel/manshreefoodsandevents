"use client";

import { useActionState } from "react";
import { addMember, changePassword } from "@/app/admin/actions";
import { Field } from "./ui";

export function AddMemberForm() {
  const [state, action, pending] = useActionState(addMember, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Name">
        <input name="name" required className="input" />
      </Field>
      <Field label="Email">
        <input name="email" type="email" required className="input" />
      </Field>
      <Field label="Temporary password" hint="At least 10 characters. Ask them to change it.">
        <input name="password" type="password" minLength={10} required className="input" />
      </Field>
      <Field label="Role">
        <select name="role" className="input" defaultValue="kitchen">
          <option value="kitchen">Kitchen: sees and updates orders</option>
          <option value="cashier">Cashier: counter sales, payments and receipts</option>
          <option value="manager">Manager: orders, menu and website</option>
          <option value="owner">Owner: everything, including team</option>
        </select>
      </Field>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="btn-primary">
          Add team member
        </button>
        {state?.error && <p className="text-sm text-maroon-700">{state.error}</p>}
        {state?.ok && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field label="Current password">
        <input name="current" type="password" required className="input" autoComplete="current-password" />
      </Field>
      <Field label="New password">
        <input name="next" type="password" minLength={10} required className="input" autoComplete="new-password" />
      </Field>
      <div className="flex items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="btn-ghost">
          Change my password
        </button>
        {state?.error && <p className="text-sm text-maroon-700">{state.error}</p>}
        {state?.ok && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}
