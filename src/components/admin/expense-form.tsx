"use client";

import { useActionState, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { saveExpense } from "@/app/admin/finance/actions";
import { Field } from "./ui";

export type ExpenseFormValues = {
  id?: string;
  spentOn: string;
  amount?: number;
  vatAmount?: number;
  category?: string;
  supplier?: string | null;
  reference?: string | null;
  paymentMethod?: string;
  paid?: boolean;
  note?: string | null;
};

export function ExpenseForm({
  values,
  categories,
  methods,
  suppliers,
  showVat,
}: {
  values: ExpenseFormValues;
  categories: string[];
  methods: Record<string, string>;
  suppliers: string[];
  showVat: boolean;
}) {
  const [state, action, pending] = useActionState(saveExpense, undefined);
  // A new key after each successful add clears the fields for the next bill.
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Fields key={state?.nonce ?? "first"} values={values} categories={categories} methods={methods} suppliers={suppliers} showVat={showVat} />
      <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
        <button disabled={pending} className="btn-primary">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} {values.id ? "Save changes" : "Add expense"}
        </button>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.message && <p className="text-sm text-leaf-600">{state.message}</p>}
      </div>
    </form>
  );
}

function Fields({
  values,
  categories,
  methods,
  suppliers,
  showVat,
}: {
  values: ExpenseFormValues;
  categories: string[];
  methods: Record<string, string>;
  suppliers: string[];
  showVat: boolean;
}) {
  const [method, setMethod] = useState(values.paymentMethod ?? "cash");
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <>
      {values.id && <input type="hidden" name="id" value={values.id} />}
      <Field label="Date on the bill">
        <input name="spentOn" type="date" required defaultValue={values.spentOn} className="input" />
      </Field>
      <Field label="Amount paid (Rs)" hint="Total on the bill, including VAT">
        <input name="amount" type="number" inputMode="numeric" min={1} required defaultValue={values.amount} className="input" />
      </Field>
      <Field label="Category">
        <select name="category" required defaultValue={values.category ?? ""} className="input">
          <option value="" disabled>
            Choose…
          </option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Supplier / shop" hint="Optional">
        <input name="supplier" list="suppliers" maxLength={120} defaultValue={values.supplier ?? ""} className="input" />
        <datalist id="suppliers">
          {suppliers.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </Field>
      <Field label="Paid by">
        <select name="paymentMethod" value={method} onChange={(e) => setMethod(e.target.value)} className="input">
          {Object.entries(methods).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </Field>
      {method === "credit" ? (
        <label className="flex items-center gap-3 self-end pb-3 text-sm text-ink-700">
          <input type="checkbox" name="paid" defaultChecked={values.paid && values.paymentMethod === "credit"} className="h-5 w-5 accent-maroon-600" />
          Already paid back to the supplier
        </label>
      ) : (
        <Field label="Supplier's bill number" hint="Optional">
          <input name="reference" maxLength={64} defaultValue={values.reference ?? ""} className="input" />
        </Field>
      )}
      {method === "credit" && (
        <Field label="Supplier's bill number" hint="Optional">
          <input name="reference" maxLength={64} defaultValue={values.reference ?? ""} className="input" />
        </Field>
      )}
      {showVat && (
        <Field label="VAT on the bill (Rs)" hint="Only if the supplier's bill shows VAT">
          <input name="vatAmount" type="number" inputMode="numeric" min={0} defaultValue={values.vatAmount || ""} className="input" />
        </Field>
      )}
      <div className="sm:col-span-2">
        <Field label="Note" hint="Optional, e.g. 20 kg buff for Saturday's event">
          <input name="note" maxLength={1000} defaultValue={values.note ?? ""} className="input" />
        </Field>
      </div>
      <div className="sm:col-span-2">
        <span className="label">Photo or PDF of the bill</span>
        <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-cream-300 bg-cream-50 p-4 text-sm text-ink-700 hover:border-maroon-300">
          <Camera className="h-6 w-6 shrink-0 text-brass-500" />
          <span>
            {picked.length ? (
              <strong>{picked.join(", ")}</strong>
            ) : (
              "Take a photo or choose files (photos or PDF, up to 6, 8 MB each). Only the owner can see them."
            )}
          </span>
          <input
            name="files"
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => setPicked([...(e.target.files ?? [])].map((f) => f.name))}
          />
        </label>
      </div>
    </>
  );
}
