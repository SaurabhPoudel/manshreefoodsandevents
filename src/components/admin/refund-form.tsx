"use client";

import { useActionState, useState } from "react";
import { Loader2, Undo2 } from "lucide-react";
import { recordRefund, type RefundState } from "@/app/admin/after-sale-actions";
import { npr } from "@/lib/format";

const METHODS = { cash: "Cash", qr: "QR / wallet transfer", bank: "Bank transfer", esewa: "eSewa", khalti: "Khalti", store_credit: "Store credit" };

export function RefundForm({ orderId, left, paidWith }: { orderId: string; left: number; paidWith: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<RefundState, FormData>(recordRefund.bind(null, orderId), undefined);
  if (!open)
    return (
      <div>
        <button type="button" onClick={() => setOpen(true)} className="btn-ghost w-full py-2">
          <Undo2 className="h-4 w-4" /> Record a refund
        </button>
        {state?.message && <p className="mt-2 text-sm text-leaf-600">{state.message}</p>}
      </div>
    );
  const online = paidWith === "khalti" || paidWith === "esewa";
  return (
    <form action={action} className="space-y-3">
      {online && (
        <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">
          Paid online: send the money back from your {paidWith === "khalti" ? "Khalti" : "eSewa"} merchant dashboard first, then record it here.
        </p>
      )}
      <label className="block">
        <span className="label">Amount (up to {npr(left)})</span>
        <input name="amount" type="number" min={1} max={left} required defaultValue={left} className="input py-2" />
      </label>
      <label className="block">
        <span className="label">Given back by</span>
        <select name="method" defaultValue={online ? paidWith : "cash"} className="input py-2">
          {Object.entries(METHODS).map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </select>
      </label>
      <label className="block">
        <span className="label">Reason</span>
        <input name="reason" required minLength={3} maxLength={255} placeholder="e.g. Missing item, late delivery" className="input py-2" />
      </label>
      <label className="block">
        <span className="label">Reference (optional)</span>
        <input name="reference" maxLength={64} className="input py-2" />
      </label>
      <div className="flex gap-2">
        <button disabled={pending} className="btn-primary flex-1 py-2">
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Record refund
        </button>
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost py-2">
          Close
        </button>
      </div>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.message && <p className="text-sm text-leaf-600">{state.message}</p>}
    </form>
  );
}
