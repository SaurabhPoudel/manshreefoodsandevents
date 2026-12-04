"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useCart } from "./cart-context";
import { npr } from "@/lib/format";

export function CartButton() {
  const { count, setOpen, lastAdded, ready } = useCart();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      className="relative inline-flex h-11 items-center gap-2 rounded-full bg-maroon-600 px-4 text-sm font-semibold text-cream-50 shadow-soft transition hover:bg-maroon-700"
      aria-label={`Open your order, ${count} items`}
    >
      <ShoppingBag className="h-5 w-5" />
      <span className="hidden sm:inline">Your order</span>
      {ready && count > 0 && (
        <span key={lastAdded} className="grid h-6 min-w-6 animate-pop place-items-center rounded-full bg-brass-400 px-1.5 text-xs font-bold text-maroon-900">
          {count}
        </span>
      )}
    </button>
  );
}

export function CartDrawer() {
  const { open, setOpen, lines, setQty, remove, subtotal, count } = useCart();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, setOpen]);

  return (
    <div className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-maroon-900/40 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "opacity-0"}`}
        onClick={() => setOpen(false)}
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Your order"
        className={`absolute top-0 right-0 flex h-full w-full max-w-md flex-col bg-cream-50 shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <header className="flex items-center justify-between border-b border-cream-200 px-6 py-5">
          <h2 className="font-display text-2xl font-semibold text-maroon-800">Your order</h2>
          <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-cream-200" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
            <ShoppingBag className="h-12 w-12 text-brass-400" />
            <p className="text-ink-500">Your order is empty. Add something delicious from the menu.</p>
            <Link href="/menu" onClick={() => setOpen(false)} className="btn-primary">
              Browse the menu
            </Link>
          </div>
        ) : (
          <>
            <ul className="flex-1 divide-y divide-cream-200 overflow-y-auto px-6">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-4 py-4">
                  <div className="flex-1">
                    <p className="font-semibold text-ink-900">{l.name}</p>
                    {l.variant && <p className="text-xs text-ink-500">{l.variant}</p>}
                    <p className="mt-1 text-sm text-maroon-700">{npr(l.price)}</p>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button type="button" onClick={() => remove(l.key)} className="text-ink-500 hover:text-maroon-600" aria-label={`Remove ${l.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <div className="flex items-center rounded-full border border-cream-300 bg-white">
                      <button type="button" className="p-2" onClick={() => setQty(l.key, l.qty - 1)} aria-label="Decrease">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-6 text-center text-sm font-semibold">{l.qty}</span>
                      <button type="button" className="p-2" onClick={() => setQty(l.key, l.qty + 1)} aria-label="Increase">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <footer className="space-y-4 border-t border-cream-200 bg-cream-100 px-6 py-5">
              <div className="flex items-baseline justify-between">
                <span className="text-ink-700">
                  Subtotal · {count} item{count === 1 ? "" : "s"}
                </span>
                <span className="font-display text-2xl font-semibold text-maroon-800">{npr(subtotal)}</span>
              </div>
              <p className="text-xs text-ink-500">Delivery fee for your area is added at checkout.</p>
              <Link href="/checkout" onClick={() => setOpen(false)} className="btn-primary w-full py-4 text-base">
                Checkout
              </Link>
            </footer>
          </>
        )}
      </aside>
    </div>
  );
}
