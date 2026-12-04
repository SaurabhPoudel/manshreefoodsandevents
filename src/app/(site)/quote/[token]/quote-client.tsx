"use client";

import { useState, useTransition } from "react";
import { Check, Loader2, Printer } from "lucide-react";
import { acceptQuote } from "./actions";

export function AcceptQuote({ token, deposit }: { token: string; deposit: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="mt-6">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await acceptQuote(token);
            if (!r.ok) setError(r.error ?? "Something went wrong.");
          })
        }
        className="btn-primary w-full py-4 text-base sm:w-auto sm:px-10"
      >
        {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} Accept this quote
      </button>
      <p className="mt-2 text-sm text-ink-500">After accepting, pay the advance of {deposit} to confirm your date.</p>
      {error && <p className="mt-2 text-sm text-maroon-700">{error}</p>}
    </div>
  );
}

export function PrintQuote() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-ghost">
      <Printer className="h-4 w-4" /> Print or save as PDF
    </button>
  );
}
