"use client";

import Link from "next/link";
import { useEffect, useEffectEvent, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Banknote,
  Check,
  ChefHat,
  ClipboardList,
  Loader2,
  Minus,
  Plus,
  Printer,
  QrCode,
  Receipt,
  Search,
  ShoppingBag,
  Trash2,
  Utensils,
  X,
} from "lucide-react";
import { lookupLoyalty, placeCounterOrder, payCounterBill, previewCounterCoupon, type CounterResult } from "@/app/admin/pos/actions";
import { redeemable, type LoyaltyRules } from "@/lib/loyalty-math";
import { afterCounterSale, printKitchenTicket, printReceipt } from "@/lib/printing/jobs";
import { npr, waLink } from "@/lib/format";
import { cashSuggestions } from "@/lib/order-labels";
import { REGION } from "@/lib/region";
import type { Category, Dish } from "@/lib/types";

export type OpenBill = {
  id: string;
  number: string;
  table: string | null;
  name: string;
  total: number;
  createdAt: string;
  items: { name: string; variant: string | null; quantity: number }[];
};

type PosSettings = { enabled: boolean; tables: string[]; dineInEnabled: boolean; qrCodes: { label: string; imageUrl: string }[] };
type Line = { key: string; id: string; name: string; variant: string | null; price: number; qty: number };
type Payment = { method: "cash" | "qr"; tendered?: number };
type Done = Extract<CounterResult, { ok: true }> & { phone: string; table: string | null };

const TZ = REGION.timeZone;
const timeOf = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit" });

export function PosScreen({
  categories,
  items,
  bills,
  pos,
  brandName,
  staffName,
  canManage,
  loyalty,
}: {
  categories: Category[];
  items: Dish[];
  bills: OpenBill[];
  pos: PosSettings;
  brandName: string;
  staffName: string;
  canManage: boolean;
  loyalty: LoyaltyRules;
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [cat, setCat] = useState<string>("all");
  const [query, setQuery] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [picking, setPicking] = useState<Dish | null>(null);
  const [fulfilment, setFulfilment] = useState<"pickup" | "dine_in">("pickup");
  const [table, setTable] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [discount, setDiscount] = useState(0);
  const [showCustomer, setShowCustomer] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [billsOpen, setBillsOpen] = useState(false);
  /** What is being paid: the current cart, or an open bill. */
  const [paying, setPaying] = useState<{ kind: "cart" } | { kind: "bill"; bill: OpenBill } | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [printNote, setPrintNote] = useState<string | null>(null);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((d) => (cat === "all" || d.categoryId === cat) && (!q || d.name.toLowerCase().includes(q) || d.nameNe?.includes(q)));
  }, [items, cat, query]);

  const subtotal = lines.reduce((a, l) => a + l.price * l.qty, 0);
  const [codeInput, setCodeInput] = useState("");
  const [coupon, setCoupon] = useState<{ code: string; discount: number } | null>(null);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [checkingCode, startCheckingCode] = useTransition();
  const couponOff = coupon ? Math.min(coupon.discount, subtotal) : 0;
  const safeDiscount = Math.min(Math.max(0, discount), subtotal - couponOff);
  const [member, setMember] = useState<{ phone: string; name: string; points: number } | null>(null);
  const [usePoints, setUsePoints] = useState(false);
  const knownMember = member && member.phone === phone ? member : null;
  const redeem = knownMember ? redeemable(loyalty, knownMember.points, subtotal - couponOff - safeDiscount) : { points: 0, value: 0 };
  const pointsOff = usePoints ? redeem.value : 0;
  const total = subtotal - couponOff - safeDiscount - pointsOff;

  // Look up the customer's points once a full mobile number is typed.
  useEffect(() => {
    if (!loyalty.enabled || !new RegExp(REGION.phonePattern).test(phone)) return;
    let live = true;
    const t = setTimeout(async () => {
      const r = await lookupLoyalty(phone).catch(() => null);
      if (live && r) setMember({ phone, name: r.name, points: r.points });
    }, 350);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [phone, loyalty.enabled]);

  function applyCode(code: string) {
    setCouponError(null);
    startCheckingCode(async () => {
      const res = await previewCounterCoupon(code, lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty })), phone);
      if (res.ok) {
        setCoupon({ code: res.code, discount: res.discount });
        setCodeInput("");
      } else {
        setCoupon(null);
        setCouponError(res.error);
      }
    });
  }
  // Re-check the code when the cart changes, since a percentage or minimum order depends on it.
  const recheckCode = useEffectEvent(() => {
    if (coupon) applyCode(coupon.code);
  });
  const lastSubtotal = useRef(subtotal);
  useEffect(() => {
    if (lastSubtotal.current === subtotal) return;
    lastSubtotal.current = subtotal;
    if (subtotal > 0) queueMicrotask(recheckCode);
  }, [subtotal]);
  const count = lines.reduce((a, l) => a + l.qty, 0);

  function add(d: Dish, variant: { name: string; price: number } | null) {
    const key = `${d.id}|${variant?.name ?? ""}`;
    setLines((ls) => {
      const found = ls.find((l) => l.key === key);
      if (found) return ls.map((l) => (l.key === key ? { ...l, qty: l.qty + 1 } : l));
      return [...ls, { key, id: d.id, name: d.name, variant: variant?.name ?? null, price: variant?.price ?? d.price, qty: 1 }];
    });
    setPicking(null);
  }

  function tap(d: Dish) {
    if (!d.isAvailable) return;
    if (d.variants.length > 1) setPicking(d);
    else add(d, d.variants[0] ?? null);
  }

  function setQty(key: string, qty: number) {
    setLines((ls) => (qty <= 0 ? ls.filter((l) => l.key !== key) : ls.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, 999) } : l))));
  }

  function reset() {
    setLines([]);
    setTable("");
    setName("");
    setPhone("");
    setNotes("");
    setDiscount(0);
    setCoupon(null);
    setCodeInput("");
    setCouponError(null);
    setUsePoints(false);
    setMember(null);
    setShowCustomer(false);
    setCartOpen(false);
  }

  function submit(payment: Payment | undefined) {
    setError(null);
    start(async () => {
      const res = await placeCounterOrder({
        fulfilment,
        table: fulfilment === "dine_in" ? table : undefined,
        name,
        phone,
        notes,
        discount: safeDiscount,
        couponCode: coupon?.code,
        redeemPoints: usePoints ? redeem.points : 0,
        lines: lines.map((l) => ({ id: l.id, variant: l.variant, qty: l.qty })),
        payment,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDone({ ...res, phone, table: fulfilment === "dine_in" ? table || null : null });
      setPrintNote(null);
      afterCounterSale({ orderId: res.orderId, placed: true, paid: res.paid, cash: payment?.method === "cash" }).then(setPrintNote);
      setPaying(null);
      reset();
      router.refresh();
    });
  }

  function payBill(bill: OpenBill, payment: Payment) {
    setError(null);
    start(async () => {
      const res = await payCounterBill(bill.id, payment);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setDone({ ...res, phone: "", table: bill.table });
      setPrintNote(null);
      afterCounterSale({ orderId: res.orderId, placed: false, paid: true, cash: payment.method === "cash" }).then(setPrintNote);
      setPaying(null);
      setBillsOpen(false);
      router.refresh();
    });
  }

  const dineIn = pos.dineInEnabled;
  const needsTable = fulfilment === "dine_in" && !table.trim();

  return (
    <div className="flex h-dvh flex-col bg-cream-100 text-ink-900" data-hide-wa>
      {/* Top bar */}
      <header className="flex items-center gap-2 bg-maroon-800 px-3 py-2.5 text-cream-50 sm:px-5">
        <p className="min-w-0 truncate font-display text-lg font-semibold">
          {brandName} <span className="font-sans text-sm font-normal text-cream-200/80">· Counter · {staffName}</span>
        </p>
        <div className="ml-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setBillsOpen(true)}
            className="flex items-center gap-1.5 rounded-lg bg-maroon-700 px-3 py-2 text-sm font-semibold hover:bg-maroon-600"
          >
            <Receipt className="h-4 w-4" /> <span className="hidden sm:inline">Open bills</span>
            {bills.length > 0 && <span className="rounded-full bg-brass-400 px-1.5 text-xs text-ink-900">{bills.length}</span>}
          </button>
          <Link href="/admin/kitchen" className="rounded-lg p-2 hover:bg-maroon-700" title="Kitchen screen" aria-label="Kitchen screen">
            <ChefHat className="h-5 w-5" />
          </Link>
          <Link href="/admin/orders" className="rounded-lg p-2 hover:bg-maroon-700" title="All orders" aria-label="All orders">
            <ClipboardList className="h-5 w-5" />
          </Link>
        </div>
      </header>

      {!pos.enabled && (
        <p className="bg-amber-100 px-4 py-2 text-sm text-amber-900">
          The counter is switched off.{canManage ? " Turn it on in Site settings → Counter and receipts." : " Ask a manager to turn it on."}
        </p>
      )}

      <div className="flex min-h-0 flex-1">
        {/* Menu */}
        <section className="flex min-w-0 flex-1 flex-col">
          <div className="space-y-3 border-b border-cream-200 bg-cream-50 p-3 sm:p-4">
            <label className="relative block">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search the menu"
                aria-label="Search the menu"
                className="input pl-9"
              />
            </label>
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {[{ id: "all", name: "All" }, ...categories].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setCat(c.id)}
                  className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                    cat === c.id ? "bg-maroon-600 text-cream-50" : "bg-white text-ink-700 ring-1 ring-cream-300 hover:ring-maroon-300"
                  }`}
                >
                  {c.name}
                </button>
              ))}
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto p-3 pb-28 sm:p-4 lg:pb-4">
            <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {visible.map((d) => {
                const prices = d.variants.length ? d.variants.map((v) => v.price) : [d.price];
                const low = Math.min(...prices);
                const inCart = lines.filter((l) => l.id === d.id).reduce((a, l) => a + l.qty, 0);
                return (
                  <li key={d.id}>
                    <button
                      type="button"
                      onClick={() => tap(d)}
                      disabled={!d.isAvailable}
                      className="relative flex h-full min-h-24 w-full flex-col items-start justify-between gap-2 rounded-2xl bg-white p-3 text-left shadow-soft ring-1 ring-maroon-900/5 transition hover:ring-maroon-300 active:scale-[0.98] disabled:opacity-45"
                    >
                      <span className="font-semibold leading-snug text-maroon-800">{d.name}</span>
                      <span className="text-sm text-ink-700">
                        {new Set(prices).size > 1 && <span className="text-xs text-ink-500">from </span>}
                        <span className="font-semibold whitespace-nowrap">{npr(low)}</span>
                        <span className="text-xs text-ink-500"> / {d.unit}</span>
                      </span>
                      {!d.isAvailable && <span className="chip bg-cream-200 text-ink-500">Sold out</span>}
                      {inCart > 0 && (
                        <span className="absolute top-2 right-2 grid h-6 min-w-6 place-items-center rounded-full bg-maroon-600 px-1.5 text-xs font-bold text-cream-50">
                          {inCart}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
            {visible.length === 0 && <p className="py-10 text-center text-ink-500">Nothing matches “{query}”.</p>}
          </div>
        </section>

        {/* Cart: a side panel on wide screens, a sheet on phones */}
        <aside
          className={`${cartOpen ? "fixed inset-0 z-30 flex" : "hidden"} min-h-0 w-full flex-col bg-white lg:static lg:z-auto lg:flex lg:w-[380px] lg:border-l lg:border-cream-200`}
          aria-label="Current order"
        >
          <div className="flex items-center justify-between border-b border-cream-200 px-4 py-3">
            <h2 className="font-display text-xl font-semibold text-maroon-800">Current order</h2>
            <button type="button" className="rounded-lg p-2 hover:bg-cream-100 lg:hidden" onClick={() => setCartOpen(false)} aria-label="Close order">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
            {dineIn && (
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-cream-100 p-1" role="radiogroup" aria-label="Order type">
                {(
                  [
                    ["pickup", "Takeaway", ShoppingBag],
                    ["dine_in", "Dine-in", Utensils],
                  ] as const
                ).map(([v, label, Icon]) => (
                  <button
                    key={v}
                    type="button"
                    role="radio"
                    aria-checked={fulfilment === v}
                    onClick={() => setFulfilment(v)}
                    className={`flex items-center justify-center gap-2 rounded-lg py-2.5 text-sm font-semibold transition ${
                      fulfilment === v ? "bg-white text-maroon-700 shadow-sm" : "text-ink-500"
                    }`}
                  >
                    <Icon className="h-4 w-4" /> {label}
                  </button>
                ))}
              </div>
            )}

            {fulfilment === "dine_in" && (
              <div>
                <p className="label">Table</p>
                {pos.tables.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {pos.tables.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setTable(t)}
                        className={`min-w-12 rounded-lg px-3 py-2 text-sm font-semibold ring-1 transition ${
                          table === t ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white text-ink-700 ring-cream-300"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                ) : (
                  <input value={table} onChange={(e) => setTable(e.target.value)} maxLength={32} placeholder="Table or name, e.g. T3" className="input" />
                )}
              </div>
            )}

            {lines.length === 0 ? (
              <p className="rounded-xl border border-dashed border-cream-300 p-6 text-center text-sm text-ink-500">Tap dishes to add them.</p>
            ) : (
              <ul className="divide-y divide-cream-200">
                {lines.map((l) => (
                  <li key={l.key} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold text-ink-900">{l.name}</p>
                      <p className="text-xs text-ink-500">
                        {l.variant ? `${l.variant} · ` : ""}
                        {npr(l.price)}
                      </p>
                    </div>
                    <div className="flex items-center rounded-full ring-1 ring-cream-300">
                      <button type="button" className="grid h-9 w-9 place-items-center" onClick={() => setQty(l.key, l.qty - 1)} aria-label={`One less ${l.name}`}>
                        {l.qty === 1 ? <Trash2 className="h-4 w-4 text-ink-500" /> : <Minus className="h-4 w-4" />}
                      </button>
                      <span className="w-7 text-center font-semibold tabular-nums">{l.qty}</span>
                      <button type="button" className="grid h-9 w-9 place-items-center" onClick={() => setQty(l.key, l.qty + 1)} aria-label={`One more ${l.name}`}>
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="w-20 text-right font-semibold whitespace-nowrap tabular-nums">{npr(l.price * l.qty)}</p>
                  </li>
                ))}
              </ul>
            )}

            {showCustomer ? (
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
                <input value={name} onChange={(e) => setName(e.target.value)} maxLength={80} placeholder="Customer name (optional)" className="input" aria-label="Customer name" />
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  inputMode="tel"
                  maxLength={16}
                  placeholder="Mobile, for receipt and offers"
                  className="input"
                  aria-label="Customer mobile"
                />
                <input value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} placeholder="Kitchen note, e.g. less spicy" className="input sm:col-span-2 lg:col-span-1" aria-label="Kitchen note" />
                {loyalty.enabled && knownMember && (
                  <div className="rounded-xl bg-brass-100/60 px-3 py-2 text-sm text-ink-700 sm:col-span-2 lg:col-span-1">
                    <p>
                      {knownMember.name ? <strong>{knownMember.name}</strong> : "New customer"} · {knownMember.points} points
                      {knownMember.points > 0 ? ` (worth ${npr(Math.floor(knownMember.points * loyalty.pointValue))})` : ""}
                    </p>
                    {redeem.points > 0 ? (
                      <label className="mt-1 flex cursor-pointer items-center gap-2 font-semibold text-maroon-700">
                        <input type="checkbox" checked={usePoints} onChange={(e) => setUsePoints(e.target.checked)} className="h-4 w-4 accent-maroon-600" />
                        Use {redeem.points} points (-{npr(redeem.value)})
                      </label>
                    ) : (
                      knownMember.points > 0 && <p className="text-xs text-ink-500">Points can be spent from {loyalty.minRedeem}.</p>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <button type="button" onClick={() => setShowCustomer(true)} className="text-sm font-semibold text-maroon-600 hover:underline">
                + Customer, phone or kitchen note
              </button>
            )}
          </div>

          <div className="space-y-3 border-t border-cream-200 bg-cream-50 p-4">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-ink-500">
                <span>Subtotal</span>
                <span className="tabular-nums">{npr(subtotal)}</span>
              </div>
              <label className="flex items-center justify-between gap-3 text-ink-500">
                <span>Discount</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={discount || ""}
                  onChange={(e) => setDiscount(Math.max(0, Math.round(Number(e.target.value) || 0)))}
                  placeholder="0"
                  className="w-24 rounded-lg border border-cream-300 bg-white px-2 py-1 text-right tabular-nums"
                />
              </label>
              {coupon ? (
                <div className="flex items-center justify-between gap-3 text-leaf-600">
                  <span className="flex items-center gap-1">
                    Code {coupon.code}
                    <button type="button" aria-label="Remove code" onClick={() => setCoupon(null)} className="rounded p-0.5 hover:bg-green-100">
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </span>
                  <span className="tabular-nums">-{npr(couponOff)}</span>
                </div>
              ) : (
                <div className="flex items-center justify-between gap-3 text-ink-500">
                  <span>Promo code</span>
                  <span className="flex gap-1">
                    <input
                      value={codeInput}
                      onChange={(e) => setCodeInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && codeInput.trim() && applyCode(codeInput)}
                      maxLength={32}
                      aria-label="Promo code"
                      className="w-24 rounded-lg border border-cream-300 bg-white px-2 py-1 uppercase"
                    />
                    <button
                      type="button"
                      disabled={!codeInput.trim() || checkingCode || !lines.length}
                      onClick={() => applyCode(codeInput)}
                      className="rounded-lg border border-cream-300 bg-white px-2 py-1 text-xs font-semibold text-maroon-700 disabled:opacity-50"
                    >
                      {checkingCode ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
                    </button>
                  </span>
                </div>
              )}
              {couponError && <p className="text-right text-xs text-red-700">{couponError}</p>}
              {pointsOff > 0 && (
                <div className="flex justify-between text-leaf-600">
                  <span>Points ({redeem.points})</span>
                  <span className="tabular-nums">-{npr(pointsOff)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 font-display text-2xl font-semibold text-maroon-800">
                <span>Total</span>
                <span className="tabular-nums">{npr(total)}</span>
              </div>
            </div>
            {error && !paying && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
            <button
              type="button"
              disabled={!lines.length || pending || needsTable || !pos.enabled}
              onClick={() => {
                setError(null);
                setPaying({ kind: "cart" });
              }}
              className="btn-primary w-full py-4 text-lg disabled:opacity-50"
            >
              <Banknote className="h-5 w-5" /> Charge {npr(total)}
            </button>
            {fulfilment === "dine_in" && (
              <button
                type="button"
                disabled={!lines.length || pending || needsTable || !pos.enabled}
                onClick={() => submit(undefined)}
                className="btn-ghost w-full disabled:opacity-50"
              >
                {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ChefHat className="h-4 w-4" />} Send to kitchen, pay later
              </button>
            )}
            {needsTable && lines.length > 0 && <p className="text-center text-xs text-ink-500">Pick a table for dine-in.</p>}
          </div>
        </aside>
      </div>

      {/* Phone: sticky bar to open the order */}
      {!cartOpen && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-cream-200 bg-white p-3 lg:hidden">
          <button type="button" onClick={() => setCartOpen(true)} className="btn-primary w-full justify-between py-3.5">
            <span className="flex items-center gap-2">
              <ShoppingBag className="h-5 w-5" /> {count} item{count === 1 ? "" : "s"}
            </span>
            <span>View order · {npr(total)}</span>
          </button>
        </div>
      )}

      {/* Variant picker */}
      {picking && (
        <Modal title={picking.name} onClose={() => setPicking(null)}>
          <div className="grid gap-2 sm:grid-cols-2">
            {picking.variants.map((v) => (
              <button
                key={v.name}
                type="button"
                onClick={() => add(picking, v)}
                className="flex items-center justify-between gap-3 rounded-xl bg-cream-50 px-4 py-4 text-left font-semibold ring-1 ring-cream-300 hover:ring-maroon-400"
              >
                <span>{v.name}</span>
                <span className="whitespace-nowrap text-maroon-700">{npr(v.price)}</span>
              </button>
            ))}
          </div>
        </Modal>
      )}

      {/* Payment */}
      {paying && (
        <PaymentModal
          total={paying.kind === "cart" ? total : paying.bill.total}
          title={paying.kind === "cart" ? "Take payment" : `Bill ${paying.bill.number}${paying.bill.table ? ` · ${paying.bill.table}` : ""}`}
          qrCodes={pos.qrCodes}
          canManage={canManage}
          pending={pending}
          error={error}
          onClose={() => {
            setPaying(null);
            setError(null);
          }}
          onPay={(p) => (paying.kind === "cart" ? submit(p) : payBill(paying.bill, p))}
        />
      )}

      {/* Open bills */}
      {billsOpen && (
        <Modal title="Open bills" onClose={() => setBillsOpen(false)}>
          {bills.length === 0 ? (
            <p className="py-6 text-center text-ink-500">No unpaid tables right now.</p>
          ) : (
            <ul className="space-y-3">
              {bills.map((b) => (
                <li key={b.id} className="rounded-xl bg-cream-50 p-4 ring-1 ring-cream-200">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-maroon-800">
                        {b.table ?? b.name} <span className="font-normal text-ink-500">· {b.number}</span>
                      </p>
                      <p className="text-xs text-ink-500">Opened {timeOf(b.createdAt)}</p>
                    </div>
                    <p className="font-display text-xl font-semibold whitespace-nowrap">{npr(b.total)}</p>
                  </div>
                  <p className="mt-2 text-sm text-ink-700">{b.items.map((i) => `${i.quantity}× ${i.name}${i.variant ? ` (${i.variant})` : ""}`).join(", ")}</p>
                  <button
                    type="button"
                    onClick={() => {
                      setError(null);
                      setBillsOpen(false);
                      setPaying({ kind: "bill", bill: b });
                    }}
                    className="btn-primary mt-3 w-full"
                  >
                    <Banknote className="h-4 w-4" /> Take payment
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Modal>
      )}

      {/* Result */}
      {done && (
        <Modal title={done.paid ? "Paid" : "Sent to the kitchen"} onClose={() => setDone(null)}>
          <div className="text-center">
            <span className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-50 text-leaf-600">
              <Check className="h-8 w-8" />
            </span>
            <p className="mt-3 text-ink-500">
              Order {done.number}
              {done.table ? ` · ${done.table}` : ""}
              {done.billNumber ? ` · Bill ${done.billNumber}` : ""}
            </p>
            {done.paid ? (
              <p className="mt-1 font-display text-3xl font-semibold text-maroon-800">{npr(done.total)}</p>
            ) : (
              <p className="mt-1 text-sm text-ink-500">Take payment from Open bills when the table is ready to pay.</p>
            )}
            {done.change > 0 && (
              <p className="mt-3 rounded-xl bg-brass-100 px-4 py-3 text-lg font-semibold text-ink-900">Give change: {npr(done.change)}</p>
            )}
          </div>
          {printNote && (
            <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {printNote}{" "}
              <a href={`/receipt/${done.token}?print=1`} target="_blank" rel="noopener" className="font-semibold underline">
                Open the receipt page
              </a>{" "}
              or check <a href="/admin/printer" className="font-semibold underline">Printer setup</a>.
            </p>
          )}
          <div className="mt-6 grid gap-2 sm:grid-cols-2">
            {done.paid && (
              <PrintAction label="Print receipt" run={() => printReceipt(done.orderId)} onError={setPrintNote} />
            )}
            <PrintAction label="Kitchen ticket" run={() => printKitchenTicket(done.orderId)} onError={setPrintNote} />
            {done.paid && done.phone && (
              <a
                href={waLink(`${REGION.phoneCountryCode}${done.phone}`, `Thank you for your order! Your receipt: ${window.location.origin}/receipt/${done.token}`)}
                target="_blank"
                rel="noopener"
                className="btn-ghost"
              >
                Send receipt on WhatsApp
              </a>
            )}
            <button type="button" onClick={() => setDone(null)} className="btn-primary sm:col-span-2">
              New order
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink-900/50 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white p-5 shadow-lift sm:rounded-3xl sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">{title}</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-cream-100" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function PaymentModal({
  total,
  title,
  qrCodes,
  canManage,
  pending,
  error,
  onClose,
  onPay,
}: {
  total: number;
  title: string;
  qrCodes: { label: string; imageUrl: string }[];
  canManage: boolean;
  pending: boolean;
  error: string | null;
  onClose: () => void;
  onPay: (p: Payment) => void;
}) {
  const [method, setMethod] = useState<"cash" | "qr">("cash");
  const [tendered, setTendered] = useState<number>(total);
  const [qrIndex, setQrIndex] = useState(0);
  const change = tendered - total;
  const qr = qrCodes[qrIndex];
  return (
    <Modal title={title} onClose={onClose}>
      <p className="text-center font-display text-4xl font-semibold text-maroon-800">{npr(total)}</p>
      <div className="mt-4 grid grid-cols-2 gap-1 rounded-xl bg-cream-100 p-1" role="radiogroup" aria-label="Payment method">
        {(
          [
            ["cash", "Cash", Banknote],
            ["qr", "QR / wallet", QrCode],
          ] as const
        ).map(([v, label, Icon]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={method === v}
            onClick={() => setMethod(v)}
            className={`flex items-center justify-center gap-2 rounded-lg py-3 font-semibold transition ${method === v ? "bg-white text-maroon-700 shadow-sm" : "text-ink-500"}`}
          >
            <Icon className="h-5 w-5" /> {label}
          </button>
        ))}
      </div>

      {method === "cash" ? (
        <div className="mt-5 space-y-3">
          <label className="block">
            <span className="label">Cash received</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              value={tendered || ""}
              onChange={(e) => setTendered(Math.max(0, Math.round(Number(e.target.value) || 0)))}
              className="input text-xl tabular-nums"
              autoFocus
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {cashSuggestions(total).map((a) => (
              <button
                key={a}
                type="button"
                onClick={() => setTendered(a)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold ring-1 ${tendered === a ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white ring-cream-300"}`}
              >
                {a === total ? "Exact" : npr(a)}
              </button>
            ))}
          </div>
          <p className={`rounded-xl px-4 py-3 text-lg font-semibold ${change < 0 ? "bg-red-50 text-red-700" : "bg-brass-100 text-ink-900"}`}>
            {change < 0 ? `Short by ${npr(-change)}` : `Change: ${npr(change)}`}
          </p>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="button" disabled={pending || change < 0} onClick={() => onPay({ method: "cash", tendered })} className="btn-primary w-full py-4 text-lg disabled:opacity-50">
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} Cash received
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {qrCodes.length > 1 && (
            <div className="flex flex-wrap justify-center gap-2">
              {qrCodes.map((q, i) => (
                <button
                  key={q.label + i}
                  type="button"
                  onClick={() => setQrIndex(i)}
                  className={`rounded-full px-3 py-1.5 text-sm font-semibold ring-1 ${i === qrIndex ? "bg-maroon-600 text-cream-50 ring-maroon-600" : "bg-white ring-cream-300"}`}
                >
                  {q.label}
                </button>
              ))}
            </div>
          )}
          {qr ? (
            <figure className="mx-auto w-full max-w-64 rounded-2xl bg-white p-3 ring-1 ring-cream-300">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={qr.imageUrl} alt={`${qr.label} payment QR`} className="aspect-square w-full object-contain" />
              <figcaption className="mt-2 text-center text-sm font-semibold">{qr.label}</figcaption>
            </figure>
          ) : (
            <p className="rounded-xl bg-cream-100 p-4 text-center text-sm text-ink-500">
              No payment QR added yet.{canManage ? " Upload your eSewa, Khalti or Fonepay QR in Site settings → Counter and receipts." : " Ask a manager to add one."}
            </p>
          )}
          <p className="text-center text-sm text-ink-500">Check the payment arrived on your phone before confirming.</p>
          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="button" disabled={pending} onClick={() => onPay({ method: "qr" })} className="btn-primary w-full py-4 text-lg disabled:opacity-50">
            {pending ? <Loader2 className="h-5 w-5 animate-spin" /> : <Check className="h-5 w-5" />} Payment received
          </button>
        </div>
      )}
    </Modal>
  );
}

function PrintAction({ label, run, onError }: { label: string; run: () => Promise<void>; onError: (msg: string | null) => void }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      className="btn-ghost"
      onClick={() => {
        setBusy(true);
        run().then(
          () => onError(null),
          (e: Error) => onError(`${label}: ${e.message}`),
        ).finally(() => setBusy(false));
      }}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} {label}
    </button>
  );
}
