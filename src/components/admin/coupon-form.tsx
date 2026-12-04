"use client";

import { useActionState, useState } from "react";
import { Loader2 } from "lucide-react";
import { saveCoupon } from "@/app/admin/coupons/actions";
import { Field } from "./ui";

export type CouponValues = {
  id?: string;
  code: string;
  description: string;
  kind: "percent" | "flat" | "free_delivery";
  value: number | null;
  minOrder: number;
  maxDiscount: number | null;
  startsAt: string;
  endsAt: string;
  usageLimit: number | null;
  perCustomerLimit: number | null;
  firstOrderOnly: boolean;
  channel: "all" | "online" | "counter";
  isPublic: boolean;
  active: boolean;
};

export const NEW_COUPON: CouponValues = {
  code: "",
  description: "",
  kind: "percent",
  value: null,
  minOrder: 0,
  maxDiscount: null,
  startsAt: "",
  endsAt: "",
  usageLimit: null,
  perCustomerLimit: 1,
  firstOrderOnly: false,
  channel: "all",
  isPublic: false,
  active: true,
};

export function CouponForm({ values, currency }: { values: CouponValues; currency: string }) {
  const [state, action, pending] = useActionState(saveCoupon, undefined);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Fields key={state?.nonce ?? "first"} values={values} currency={currency} />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {values.id ? "Save changes" : "Create code"}
        </button>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.message && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}

function Fields({ values: v, currency }: { values: CouponValues; currency: string }) {
  const [kind, setKind] = useState(v.kind);
  const n = (x: number | null) => (x == null ? "" : String(x));
  return (
    <>
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <Field label="Code" hint="What customers type, e.g. DASHAIN15">
        <input name="code" required maxLength={32} defaultValue={v.code} className="input uppercase" autoComplete="off" />
      </Field>
      <Field label="Offer">
        <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as CouponValues["kind"])} className="input">
          <option value="percent">Percentage off</option>
          <option value="flat">Fixed amount off ({currency})</option>
          <option value="free_delivery">Free delivery</option>
        </select>
      </Field>
      {kind !== "free_delivery" && (
        <Field label={kind === "percent" ? "Percent off" : `Amount off (${currency})`}>
          <input name="value" type="number" inputMode="numeric" min={1} max={kind === "percent" ? 100 : undefined} required defaultValue={n(v.value)} className="input" />
        </Field>
      )}
      {kind === "percent" && (
        <Field label={`Most it can take off (${currency})`} hint="Optional cap">
          <input name="maxDiscount" type="number" inputMode="numeric" min={1} defaultValue={n(v.maxDiscount)} className="input" />
        </Field>
      )}
      <Field label={`Minimum order (${currency})`} hint="Before delivery. 0 for none.">
        <input name="minOrder" type="number" inputMode="numeric" min={0} defaultValue={v.minOrder || ""} placeholder="0" className="input" />
      </Field>
      <Field label="Works on">
        <select name="channel" defaultValue={v.channel} className="input">
          <option value="all">Website and counter</option>
          <option value="online">Website orders only</option>
          <option value="counter">Counter only</option>
        </select>
      </Field>
      <Field label="Starts" hint="Optional">
        <input name="startsAt" type="date" defaultValue={v.startsAt} className="input" />
      </Field>
      <Field label="Ends (last day)" hint="Optional">
        <input name="endsAt" type="date" defaultValue={v.endsAt} className="input" />
      </Field>
      <Field label="Total uses allowed" hint="Blank for no limit">
        <input name="usageLimit" type="number" inputMode="numeric" min={1} defaultValue={n(v.usageLimit)} className="input" />
      </Field>
      <Field label="Uses per customer" hint="By phone number. Blank for no limit.">
        <input name="perCustomerLimit" type="number" inputMode="numeric" min={1} defaultValue={n(v.perCustomerLimit)} className="input" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Note for customers" hint="Optional, shown on checkout, e.g. Dashain special: 15% off family sets">
          <input name="description" maxLength={255} defaultValue={v.description} className="input" />
        </Field>
      </div>
      <div className="grid gap-3 sm:col-span-2 sm:grid-cols-3">
        <Check name="firstOrderOnly" label="First order only" defaultChecked={v.firstOrderOnly} />
        <Check name="isPublic" label="Show on the checkout page" defaultChecked={v.isPublic} />
        <Check name="active" label="Active" defaultChecked={v.active} />
      </div>
    </>
  );
}

function Check({ name, label, defaultChecked }: { name: string; label: string; defaultChecked: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-sm font-medium text-ink-700">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-5 w-5 accent-maroon-600" />
      {label}
    </label>
  );
}
