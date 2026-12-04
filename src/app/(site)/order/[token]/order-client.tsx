"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Loader2, RotateCcw, Star } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { rateOrder, retryPayment } from "@/app/(site)/checkout/actions";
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

export function RateOrder({ token, tags }: { token: string; tags: { good: string[]; bad: string[] } }) {
  const [rating, setRating] = useState(0);
  const [picked, setPicked] = useState<string[]>([]);
  const [comment, setComment] = useState("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (done) return <p className="card mt-6 p-6 text-center font-semibold text-leaf-600">Thank you for your rating!</p>;
  const options = rating === 0 ? [] : rating >= 4 ? tags.good : tags.bad;
  return (
    <div className="card mt-6 p-6">
      <h2 className="font-display text-2xl font-semibold text-maroon-800">How was your food?</h2>
      <div className="mt-3 flex gap-1" role="radiogroup" aria-label="Rating">
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={`${n} star${n > 1 ? "s" : ""}`}
            onClick={() => {
              setRating(n);
              setPicked([]);
            }}
            className="rounded-lg p-1 transition hover:scale-110"
          >
            <Star className={`h-9 w-9 ${n <= rating ? "fill-brass-400 text-brass-500" : "text-cream-300"}`} />
          </button>
        ))}
      </div>
      {rating > 0 && (
        <>
          <div className="mt-4 flex flex-wrap gap-2">
            {options.map((t) => {
              const on = picked.includes(t);
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== t) : [...p, t]))}
                  className={`rounded-full px-3 py-1.5 text-sm ring-1 ${on ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white text-ink-700 ring-cream-300"}`}
                >
                  {t}
                </button>
              );
            })}
          </div>
          <label htmlFor="rate-comment" className="label mt-4">
            Tell us more <span className="font-normal text-ink-500">(optional)</span>
          </label>
          <textarea id="rate-comment" rows={2} maxLength={1000} value={comment} onChange={(e) => setComment(e.target.value)} className="input" />
          <button
            type="button"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await rateOrder(token, { rating, tags: picked, comment });
                if (r.ok) setDone(true);
                else setError(r.error ?? "Something went wrong.");
              })
            }
            className="btn-primary mt-4"
          >
            {pending && <Loader2 className="h-4 w-4 animate-spin" />} Send rating
          </button>
          {error && <p className="mt-2 text-sm text-maroon-700">{error}</p>}
        </>
      )}
    </div>
  );
}
