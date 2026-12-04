"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, RotateCcw } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { retryPayment } from "@/app/(site)/checkout/actions";
import { npr } from "@/lib/format";

export function AutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}

const names = { khalti: "Khalti", esewa: "eSewa", cod: "cash on delivery" } as const;

export function PaymentRetry({
  token,
  method,
  status,
  hadError,
  payments,
  total,
}: {
  token: string;
  method: "khalti" | "esewa" | "cod";
  status: string;
  hadError: boolean;
  payments: { cod: boolean; khalti: boolean; esewa: boolean };
  total: number;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function go(m: "khalti" | "esewa" | "cod") {
    setError(null);
    start(async () => {
      const res = await retryPayment(token, m);
      if (!res.ok) return setError(res.error);
      if (res.external) window.location.href = res.redirect;
      else {
        router.push(res.redirect);
        router.refresh();
      }
    });
  }

  return (
    <div className="mt-8 rounded-3xl border border-brass-300 bg-brass-100/60 p-6 text-center">
      <p className="font-semibold text-maroon-800">
        {hadError || status === "failed" ? "Your payment did not go through." : `Payment of ${npr(total)} is not complete yet.`}
      </p>
      <p className="mt-1 text-sm text-ink-500">Your order is saved. Pay now, or choose another way to pay.</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {(["khalti", "esewa", "cod"] as const)
          .filter((m) => payments[m])
          .map((m) => (
            <button key={m} type="button" disabled={pending} onClick={() => go(m)} className={m === method ? "btn-primary" : "btn-ghost"}>
              {pending && m === method && <Loader2 className="h-4 w-4 animate-spin" />}
              {m === "cod" ? "Pay cash on delivery" : `Pay with ${names[m]}`}
            </button>
          ))}
      </div>
      {error && <p className="mt-3 text-sm text-maroon-700">{error}</p>}
    </div>
  );
}

export type ReorderLine = { id: string; slug: string; name: string; variant: string | null; price: number; qty: number };

/** Puts the same dishes (at today's prices, skipping anything no longer on the menu) back in the cart. */
export function ReorderButton({ lines, skipped }: { lines: ReorderLine[]; skipped: number }) {
  const { add, setOpen } = useCart();
  if (lines.length === 0) return null;
  return (
    <div className="mt-6 text-center">
      <button
        type="button"
        className="btn-primary"
        onClick={() => {
          for (const { qty, ...line } of lines) add(line, qty);
          setOpen(true);
        }}
      >
        <RotateCcw className="h-4 w-4" /> Order this again
      </button>
      {skipped > 0 && <p className="mt-2 text-xs text-ink-500">{skipped} item(s) from this order are not on the menu right now.</p>}
    </div>
  );
}
