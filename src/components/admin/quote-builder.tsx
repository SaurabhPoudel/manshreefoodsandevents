"use client";

import { useActionState, useState } from "react";
import { Loader2, Plus, Send, Trash2 } from "lucide-react";
import { saveQuote, type EventFormState } from "@/app/admin/events/actions";
import { depositFor, quoteTotals, type QuoteLine } from "@/lib/event-math";
import { npr } from "@/lib/format";
import { Field } from "./ui";

type MenuOption = { label: string; unit: string; price: number };
type Row = QuoteLine & { key: number };

export function QuoteBuilder({
  eventId,
  initial,
  menu,
  depositPercent,
  validDays,
  sent,
}: {
  eventId: string;
  initial: {
    lines: QuoteLine[];
    discount: number;
    depositDue: number | null;
    quoteNotes: string;
    internalNotes: string;
    eventDate: string;
    eventTime: string;
    guests: number;
    venue: string;
  };
  menu: MenuOption[];
  depositPercent: number;
  validDays: number;
  sent: boolean;
}) {
  const [state, action, pending] = useActionState<EventFormState, FormData>(saveQuote.bind(null, eventId), undefined);
  const [rows, setRows] = useState<Row[]>(() => initial.lines.map((l, i) => ({ ...l, key: i })));
  const [nextKey, setNextKey] = useState(initial.lines.length);
  const [guests, setGuests] = useState(initial.guests);
  const [discount, setDiscount] = useState(initial.discount);
  const [deposit, setDeposit] = useState<string>(initial.depositDue == null ? "" : String(initial.depositDue));
  const [pick, setPick] = useState("");

  const totals = quoteTotals(rows, discount);
  const autoDeposit = depositFor(totals.total, depositPercent);

  function add(l: QuoteLine) {
    setRows((r) => [...r, { ...l, key: nextKey }]);
    setNextKey((k) => k + 1);
  }
  const update = (key: number, patch: Partial<QuoteLine>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...patch } : x)));

  return (
    <form action={action} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-4">
        <Field label="Event date">
          <input name="eventDate" type="date" required defaultValue={initial.eventDate} className="input" />
        </Field>
        <Field label="Time">
          <input name="eventTime" maxLength={40} defaultValue={initial.eventTime} className="input" />
        </Field>
        <Field label="Guests">
          <input name="guests" type="number" min={1} required value={guests} onChange={(e) => setGuests(Math.max(1, Number(e.target.value) || 1))} className="input" />
        </Field>
        <Field label="Venue">
          <input name="venue" maxLength={300} defaultValue={initial.venue} className="input" />
        </Field>
      </div>

      <div>
        <p className="label">Quote</p>
        {rows.length === 0 && <p className="rounded-xl border border-dashed border-cream-300 p-4 text-sm text-ink-500">No lines yet. Add menu items or a custom line.</p>}
        <ul className="space-y-3">
          {rows.map((r) => (
            <li key={r.key} className="grid grid-cols-3 gap-2 rounded-xl bg-cream-50 p-3 ring-1 ring-cream-200 sm:grid-cols-[90px_110px_120px_1fr]">
              <input name="line.name" value={r.name} onChange={(e) => update(r.key, { name: e.target.value })} maxLength={160} placeholder="Item" className="input col-span-3 py-2 sm:col-span-4" aria-label="Item" />
              <input name="line.qty" type="number" min={0.01} step="any" value={r.qty} onChange={(e) => update(r.key, { qty: Number(e.target.value) })} className="input px-3 py-2" aria-label="Quantity" />
              <input name="line.unit" value={r.unit} onChange={(e) => update(r.key, { unit: e.target.value })} maxLength={24} placeholder="unit" className="input px-3 py-2" aria-label="Unit" />
              <input name="line.price" type="number" min={0} value={r.price} onChange={(e) => update(r.key, { price: Number(e.target.value) })} className="input px-3 py-2" aria-label="Rate" />
              <div className="col-span-3 flex items-center justify-end gap-1 sm:col-span-1">
                <span className="text-sm font-semibold whitespace-nowrap tabular-nums">{npr(Math.round((r.qty || 0) * (r.price || 0)))}</span>
                <button type="button" aria-label={`Remove ${r.name || "line"}`} onClick={() => setRows((x) => x.filter((y) => y.key !== r.key))} className="rounded-lg p-2 text-ink-500 hover:bg-maroon-50 hover:text-maroon-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
        {rows.length > 0 && <p className="mt-1 text-xs text-ink-500">Each line: item, then quantity, unit and rate (Rs)</p>}
        <div className="mt-3 flex flex-wrap gap-2">
          <select value={pick} onChange={(e) => setPick(e.target.value)} className="input max-w-xs py-2" aria-label="Add from menu">
            <option value="">Add from the menu…</option>
            {menu.map((m, i) => (
              <option key={i} value={String(i)}>
                {m.label} · {npr(m.price)}/{m.unit}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={pick === ""}
            onClick={() => {
              const m = menu[Number(pick)];
              if (m) add({ name: m.label, qty: m.unit.includes("person") ? guests : 1, unit: m.unit, price: m.price });
              setPick("");
            }}
            className="btn-ghost py-2"
          >
            <Plus className="h-4 w-4" /> Add
          </button>
          <button type="button" onClick={() => add({ name: "", qty: 1, unit: "", price: 0 })} className="btn-ghost py-2">
            <Plus className="h-4 w-4" /> Custom line
          </button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Discount (Rs)">
          <input name="discount" type="number" min={0} value={discount || ""} placeholder="0" onChange={(e) => setDiscount(Math.max(0, Math.round(Number(e.target.value) || 0)))} className="input" />
        </Field>
        <Field label="Advance to confirm (Rs)" hint={`Blank uses ${depositPercent}%: ${npr(autoDeposit)}`}>
          <input name="depositDue" type="number" min={0} value={deposit} placeholder={String(autoDeposit)} onChange={(e) => setDeposit(e.target.value)} className="input" />
        </Field>
        <Field label="Quote valid for (days)">
          <input name="validDays" type="number" min={1} max={90} defaultValue={validDays} className="input" />
        </Field>
      </div>
      <p className="text-right font-display text-2xl font-semibold text-maroon-800">
        Total {npr(totals.total)}
        <span className="ml-2 text-base font-normal text-ink-500">
          ({guests > 0 ? `${npr(Math.round(totals.total / guests))} per guest` : ""})
        </span>
      </p>

      <Field label="Notes for the customer" hint="Shown on the quote: what's included, serving staff, plates, timing">
        <textarea name="quoteNotes" rows={3} maxLength={3000} defaultValue={initial.quoteNotes} className="input" />
      </Field>
      <Field label="Staff notes" hint="Only staff see these">
        <textarea name="internalNotes" rows={2} maxLength={3000} defaultValue={initial.internalNotes} className="input" />
      </Field>

      <div className="flex flex-wrap items-center gap-3">
        <button name="intent" value="save" disabled={pending} className="btn-ghost">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Save draft
        </button>
        <button name="intent" value="send" disabled={pending || rows.length === 0} className="btn-primary">
          <Send className="h-4 w-4" /> {sent ? "Update and resend quote" : "Save and send quote"}
        </button>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.message && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}
