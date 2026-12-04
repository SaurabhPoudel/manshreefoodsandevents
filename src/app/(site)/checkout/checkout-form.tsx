"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { Bike, Loader2, Lock, Store, Tag, X } from "lucide-react";
import { useCart } from "@/components/cart/cart-context";
import { buildSlots, type Slot } from "@/lib/slots";
import { npr, telHref } from "@/lib/format";
import type { SiteSettings } from "@/lib/settings-schema";
import type { Zone } from "@/lib/types";
import { previewCoupon, submitOrder } from "./actions";

type Props = {
  ordering: SiteSettings["ordering"];
  zones: Zone[];
  payments: { cod: boolean; khalti: boolean; esewa: boolean };
  phone: string;
  offers?: { code: string; label: string; description: string | null }[];
};

const methodInfo = {
  khalti: { label: "Khalti", hint: "Pay with your Khalti wallet, mobile banking or card", color: "bg-[#5c2d91]" },
  esewa: { label: "eSewa", hint: "Pay with your eSewa wallet", color: "bg-[#60bb46]" },
  cod: { label: "Cash on delivery", hint: "Pay in cash when your food arrives", color: "bg-maroon-600" },
} as const;

export function CheckoutForm({ ordering, zones, payments, phone, offers = [] }: Props) {
  const router = useRouter();
  const { lines, subtotal, ready, clear } = useCart();
  const [pending, startTransition] = useTransition();
  const [slots, setSlots] = useState<Slot[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const methods = (["khalti", "esewa", "cod"] as const).filter((m) => payments[m]);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    fulfilment: "delivery" as "delivery" | "pickup",
    zoneId: "",
    address: "",
    slot: "",
    notes: "",
    paymentMethod: (methods[0] ?? "cod") as "cod" | "khalti" | "esewa",
    marketingOptIn: false,
  });

  useEffect(() => {
    const s = buildSlots(ordering, Date.now());
    queueMicrotask(() => {
      setSlots(s);
      setForm((f) => (f.slot ? f : { ...f, slot: s[0]?.value ?? "" }));
    });
  }, [ordering]);

  const zone = zones.find((z) => z.id === form.zoneId);
  const deliveryFee = form.fulfilment === "delivery" ? (zone?.fee ?? 0) : 0;
  const [codeInput, setCodeInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number; label: string } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checking, startChecking] = useTransition();
  const discount = coupon ? Math.min(coupon.discount, subtotal + deliveryFee) : 0;
  const total = subtotal + deliveryFee - discount;

  function applyCoupon(code: string) {
    setCouponError(null);
    startChecking(async () => {
      const res = await previewCoupon({
        code,
        lines: lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty })),
        fulfilment: form.fulfilment,
        zoneId: form.zoneId || undefined,
        phone: form.phone,
      });
      if (res.ok) {
        setCoupon({ code: res.code, discount: res.discount, label: res.label });
        setCodeInput(res.code);
      } else {
        setCoupon(null);
        setCouponError(res.error);
      }
    });
  }

  // The discount depends on the cart, delivery area and type, so check the code again when they change.
  const couponKey = `${subtotal}|${form.fulfilment}|${form.zoneId}`;
  const recheck = useEffectEvent(() => {
    if (coupon) applyCoupon(coupon.code);
  });
  const firstKey = useRef(couponKey);
  useEffect(() => {
    if (firstKey.current === couponKey) return;
    firstKey.current = couponKey;
    recheck();
  }, [couponKey]);
  const days = useMemo(() => [...new Set(slots.map((s) => s.day))], [slots]);
  const [day, setDay] = useState<string | null>(null);
  const activeDay = day ?? days[0];

  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }));

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const res = await submitOrder({
        ...form,
        couponCode: coupon?.code,
        lines: lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty })),
      });
      if (!res.ok) {
        setError(res.error);
        setFieldErrors(res.fieldErrors ?? {});
        if (res.fieldErrors?.couponCode) {
          setCoupon(null);
          setCouponError(res.error);
        }
        return;
      }
      clear();
      if (res.external) window.location.href = res.redirect;
      else router.push(res.redirect);
    });
  }

  if (!ready) return <div className="mt-10 h-96 animate-pulse rounded-3xl bg-cream-200/60" />;

  if (lines.length === 0) {
    return (
      <div className="card mt-10 p-12 text-center">
        <p className="text-lg text-ink-500">Your order is empty.</p>
        <Link href="/menu" className="btn-primary mt-6">
          Browse the menu
        </Link>
      </div>
    );
  }

  if (!ordering.acceptingOrders) {
    return (
      <div className="card mt-10 p-12 text-center">
        <p className="text-lg text-ink-700">We are not taking online orders right now.</p>
        <a href={telHref(phone)} className="btn-primary mt-6">
          Call {phone}
        </a>
      </div>
    );
  }

  const err = (k: string) => fieldErrors[k] && <p className="mt-1 text-sm text-maroon-600">{fieldErrors[k]}</p>;

  return (
    <form onSubmit={onSubmit} className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px] [&>*]:min-w-0" noValidate>
      <div className="space-y-8">
        <fieldset className="min-w-0 card space-y-5 p-6 sm:p-8">
          <legend className="sr-only">Your details</legend>
          <h2 className="font-display text-2xl font-semibold text-maroon-800">1. Your details</h2>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">
                Full name
              </label>
              <input id="name" className="input" autoComplete="name" value={form.name} onChange={(e) => set("name", e.target.value)} required />
              {err("name")}
            </div>
            <div>
              <label htmlFor="phone" className="label">
                Mobile number
              </label>
              <input
                id="phone"
                className="input"
                inputMode="tel"
                autoComplete="tel"
                placeholder="98XXXXXXXX"
                value={form.phone}
                onChange={(e) => set("phone", e.target.value)}
                required
              />
              {err("phone")}
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="email" className="label">
                Email <span className="font-normal text-ink-500">(optional, for your receipt)</span>
              </label>
              <input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={(e) => set("email", e.target.value)} />
              {err("email")}
            </div>
            <label className="flex items-start gap-3 text-sm text-ink-700 sm:col-span-2">
              <input
                type="checkbox"
                checked={form.marketingOptIn}
                onChange={(e) => set("marketingOptIn", e.target.checked)}
                className="mt-0.5 h-5 w-5 shrink-0 accent-maroon-600"
              />
              <span>
                Send me festival specials and offers by SMS, WhatsApp or email. <span className="text-ink-500">Optional. You can unsubscribe any time.</span>
              </span>
            </label>
          </div>
        </fieldset>

        <fieldset className="min-w-0 card space-y-5 p-6 sm:p-8">
          <legend className="sr-only">Delivery</legend>
          <h2 className="font-display text-2xl font-semibold text-maroon-800">2. Delivery or pickup</h2>
          <div className="grid grid-cols-2 gap-3">
            {(
              [
                ["delivery", "Delivery", Bike],
                ...(ordering.pickupEnabled ? [["pickup", "Pickup", Store] as const] : []),
              ] as const
            ).map(([v, label, Icon]) => (
              <button
                key={v}
                type="button"
                aria-pressed={form.fulfilment === v}
                onClick={() => set("fulfilment", v)}
                className={`flex items-center justify-center gap-2 rounded-2xl border-2 p-4 font-semibold transition ${
                  form.fulfilment === v ? "border-maroon-600 bg-maroon-50 text-maroon-700" : "border-cream-300 bg-white text-ink-700"
                }`}
              >
                <Icon className="h-5 w-5" /> {label}
              </button>
            ))}
          </div>
          {form.fulfilment === "delivery" && (
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="zone" className="label">
                  Area
                </label>
                <select id="zone" className="input" value={form.zoneId} onChange={(e) => set("zoneId", e.target.value)}>
                  <option value="">Choose your area</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name} · {npr(z.fee)}
                    </option>
                  ))}
                </select>
                {err("zoneId")}
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="address" className="label">
                  Address and landmark
                </label>
                <textarea
                  id="address"
                  rows={2}
                  className="input"
                  autoComplete="street-address"
                  placeholder="House, tole, nearby landmark"
                  value={form.address}
                  onChange={(e) => set("address", e.target.value)}
                />
                {err("address")}
              </div>
            </div>
          )}

          <div>
            <p className="label">When should we have it ready?</p>
            {slots.length === 0 ? (
              <p className="text-sm text-ink-500">No delivery times available right now.</p>
            ) : (
              <>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
                  {days.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDay(d);
                        const first = slots.find((s) => s.day === d);
                        if (first) set("slot", first.value);
                      }}
                      className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                        activeDay === d ? "bg-maroon-600 text-cream-50" : "bg-cream-200 text-ink-700 hover:bg-cream-300"
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {slots
                    .filter((s) => s.day === activeDay)
                    .map((s) => (
                      <label
                        key={s.value}
                        className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm transition ${
                          form.slot === s.value ? "border-maroon-600 bg-maroon-50 font-semibold text-maroon-700" : "border-cream-300 bg-white text-ink-700"
                        }`}
                      >
                        <input type="radio" name="slot" value={s.value} checked={form.slot === s.value} onChange={() => set("slot", s.value)} className="sr-only" />
                        {s.label}
                      </label>
                    ))}
                </div>
              </>
            )}
            {err("slot")}
          </div>
          <div>
            <label htmlFor="notes" className="label">
              Notes for the kitchen <span className="font-normal text-ink-500">(optional)</span>
            </label>
            <textarea id="notes" rows={2} className="input" placeholder="Less spicy, extra achar, gate code…" value={form.notes} onChange={(e) => set("notes", e.target.value)} />
          </div>
        </fieldset>

        <fieldset className="min-w-0 card space-y-4 p-6 sm:p-8">
          <legend className="sr-only">Payment</legend>
          <h2 className="font-display text-2xl font-semibold text-maroon-800">3. Payment</h2>
          {methods.map((m) => (
            <label
              key={m}
              className={`flex cursor-pointer items-center gap-4 rounded-2xl border-2 p-4 transition ${
                form.paymentMethod === m ? "border-maroon-600 bg-maroon-50" : "border-cream-300 bg-white"
              }`}
            >
              <input type="radio" name="payment" value={m} checked={form.paymentMethod === m} onChange={() => set("paymentMethod", m)} className="h-5 w-5 accent-maroon-600" />
              <span className={`grid h-10 w-10 place-items-center rounded-xl text-xs font-bold text-white ${methodInfo[m].color}`}>{methodInfo[m].label.slice(0, 2)}</span>
              <span>
                <span className="block font-semibold text-ink-900">{methodInfo[m].label}</span>
                <span className="block text-sm text-ink-500">{methodInfo[m].hint}</span>
              </span>
            </label>
          ))}
        </fieldset>
      </div>

      <aside className="lg:sticky lg:top-28 lg:self-start">
        <div className="card p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Order summary</h2>
          <ul className="mt-5 divide-y divide-cream-200 text-sm">
            {lines.map((l) => (
              <li key={l.key} className="flex justify-between gap-4 py-3">
                <span>
                  <span className="font-semibold">{l.qty} ×</span> {l.name}
                  {l.variant && <span className="block text-xs text-ink-500">{l.variant}</span>}
                </span>
                <span className="shrink-0">{npr(l.qty * l.price)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-4 space-y-2 border-t border-cream-200 pt-4 text-sm">
            <div className="flex justify-between">
              <dt className="text-ink-500">Subtotal</dt>
              <dd>{npr(subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-ink-500">Delivery</dt>
              <dd>{form.fulfilment === "pickup" ? "Free" : zone ? npr(deliveryFee) : "Choose area"}</dd>
            </div>
            {coupon && (
              <div className="flex justify-between text-leaf-600">
                <dt>Discount ({coupon.code})</dt>
                <dd>-{npr(discount)}</dd>
              </div>
            )}
            <div className="flex justify-between border-t border-cream-200 pt-3 text-lg">
              <dt className="font-semibold">Total</dt>
              <dd className="font-display text-2xl font-semibold text-maroon-800">{npr(total)}</dd>
            </div>
          </dl>
          <div className="mt-5 border-t border-cream-200 pt-4">
            {coupon ? (
              <div className="flex items-center gap-3 rounded-xl bg-green-50 px-3 py-2 text-sm text-leaf-600">
                <Tag className="h-4 w-4 shrink-0" />
                <span className="min-w-0 flex-1">
                  <strong>{coupon.code}</strong> applied · {coupon.label}
                </span>
                <button
                  type="button"
                  aria-label="Remove code"
                  onClick={() => {
                    setCoupon(null);
                    setCodeInput("");
                  }}
                  className="rounded-lg p-1 hover:bg-green-100"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <>
                <label htmlFor="coupon" className="label">
                  Promo code
                </label>
                <div className="flex gap-2">
                  <input
                    id="coupon"
                    className="input min-w-0 flex-1 uppercase"
                    autoComplete="off"
                    maxLength={32}
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        if (codeInput.trim()) applyCoupon(codeInput);
                      }
                    }}
                  />
                  <button type="button" disabled={checking || !codeInput.trim()} onClick={() => applyCoupon(codeInput)} className="btn-ghost shrink-0 px-4">
                    {checking ? <Loader2 className="h-4 w-4 animate-spin" /> : "Apply"}
                  </button>
                </div>
                {couponError && <p className="mt-1.5 text-sm text-maroon-700">{couponError}</p>}
                {offers.length > 0 && (
                  <ul className="mt-3 space-y-2">
                    {offers.map((o) => (
                      <li key={o.code}>
                        <button
                          type="button"
                          onClick={() => applyCoupon(o.code)}
                          className="flex w-full items-center gap-2 rounded-xl border border-dashed border-brass-300 px-3 py-2 text-left text-sm hover:bg-cream-100"
                        >
                          <Tag className="h-4 w-4 shrink-0 text-brass-500" />
                          <span className="min-w-0 flex-1">
                            <strong>{o.code}</strong> · {o.description || o.label}
                          </span>
                          <span className="font-semibold text-maroon-700">Use</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </div>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-maroon-50 p-3 text-sm text-maroon-700">
              {error}
            </p>
          )}
          <button type="submit" disabled={pending || slots.length === 0} className="btn-primary mt-6 w-full py-4 text-base">
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Lock className="h-4 w-4" />}
            {form.paymentMethod === "cod" ? `Place order · ${npr(total)}` : `Pay ${npr(total)} with ${methodInfo[form.paymentMethod].label}`}
          </button>
          <p className="mt-3 text-center text-xs text-ink-500">Prices are confirmed by our kitchen when you place the order.</p>
        </div>
      </aside>
    </form>
  );
}
