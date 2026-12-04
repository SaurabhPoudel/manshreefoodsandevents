"use client";

import { useActionState, useState, useTransition } from "react";
import { Check, Copy, Loader2 } from "lucide-react";
import { recordEventPayment, setEventStatus, type EventFormState } from "@/app/admin/events/actions";
import { EVENT_PAYMENT_METHODS } from "@/lib/event-math";
import { Field } from "./ui";

export function EventPaymentForm({ eventId, suggested, today }: { eventId: string; suggested: { kind: "deposit" | "balance"; amount: number }; today: string }) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(recordEventPayment.bind(null, eventId), undefined);
  return (
    <form action={action} key={state?.message} className="grid gap-3 sm:grid-cols-2">
      <Field label="For">
        <select name="kind" defaultValue={suggested.kind} className="input py-2">
          <option value="deposit">Advance</option>
          <option value="balance">Balance / other payment</option>
          <option value="refund">Refund to customer</option>
        </select>
      </Field>
      <Field label="Amount (Rs)">
        <input name="amount" type="number" min={1} required defaultValue={suggested.amount || ""} className="input py-2" />
      </Field>
      <Field label="Paid by">
        <select name="method" defaultValue="qr" className="input py-2">
          {Object.entries(EVENT_PAYMENT_METHODS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Date">
        <input name="paidAt" type="date" defaultValue={today} className="input py-2" />
      </Field>
      <div className="sm:col-span-2">
        <Field label="Reference or note" hint="Optional, e.g. eSewa transaction ID">
          <input name="reference" maxLength={64} className="input py-2" />
        </Field>
      </div>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        <button disabled={pending} className="btn-primary py-2">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Record payment
        </button>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.message && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}

export function EventStatusButtons({ eventId, options }: { eventId: string; options: { status: string; label: string; danger?: boolean }[] }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.status}
          type="button"
          disabled={pending}
          onClick={() => (!o.danger || confirm(`${o.label}?`)) && start(() => setEventStatus(eventId, o.status))}
          className={`rounded-xl px-3 py-2 text-sm font-semibold ring-1 disabled:opacity-50 ${o.danger ? "text-maroon-700 ring-maroon-200 hover:bg-maroon-50" : "text-ink-700 ring-cream-300 hover:bg-cream-100"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() => navigator.clipboard?.writeText(url).then(() => {
        setDone(true);
        setTimeout(() => setDone(false), 2000);
      })}
      className="btn-ghost py-2"
    >
      {done ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {done ? "Copied" : "Copy quote link"}
    </button>
  );
}
