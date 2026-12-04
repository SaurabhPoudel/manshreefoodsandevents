"use client";

import { useRef, useState, useTransition } from "react";
import { Loader2, X } from "lucide-react";
import { cancelOrder } from "@/app/admin/actions";

/** Cancel button that requires a reason, picked from presets or typed. */
export function CancelOrderButton({
  id,
  number,
  reasons,
  className = "rounded-full px-3 py-2 text-xs font-semibold text-ink-500 hover:bg-cream-200",
}: {
  id: string;
  number: string;
  reasons: string[];
  className?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function submit() {
    setError(null);
    start(async () => {
      const res = await cancelOrder(id, reason);
      if (res?.error) setError(res.error);
      else ref.current?.close();
    });
  }

  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()} className={className}>
        Cancel
      </button>
      <dialog
        ref={ref}
        aria-labelledby={`cancel-${id}`}
        className="m-auto w-[min(92vw,28rem)] rounded-2xl p-0 text-ink-900 shadow-lift backdrop:bg-ink-900/60"
      >
        <div className="p-6">
          <div className="flex items-start justify-between gap-4">
            <h2 id={`cancel-${id}`} className="font-display text-2xl font-semibold">
              Cancel {number}?
            </h2>
            <button type="button" aria-label="Close" onClick={() => ref.current?.close()} className="rounded-lg p-1 text-ink-500 hover:bg-cream-100">
              <X className="h-5 w-5" />
            </button>
          </div>
          <p className="mt-1 text-sm text-ink-500">The customer sees this reason on their order page.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {reasons.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`rounded-full px-3 py-2 text-sm font-medium ring-1 ${reason === r ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white ring-cream-300 hover:bg-cream-100"}`}
              >
                {r}
              </button>
            ))}
          </div>
          <label htmlFor={`reason-${id}`} className="label mt-4">
            Reason
          </label>
          <textarea
            id={`reason-${id}`}
            rows={2}
            maxLength={255}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Pick one above or type your own"
            className="input"
          />
          {error && <p className="mt-2 text-sm text-maroon-700">{error}</p>}
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={() => ref.current?.close()} className="btn-ghost">
              Keep order
            </button>
            <button type="button" disabled={pending || reason.trim().length < 3} onClick={submit} className="btn-primary bg-red-700 hover:bg-red-800 disabled:opacity-50">
              {pending && <Loader2 className="h-4 w-4 animate-spin" />} Cancel order
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
