"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import { useCart } from "./cart-context";
import { npr } from "@/lib/format";
import type { Dish } from "@/lib/types";

type Props = {
  dish: Pick<Dish, "id" | "slug" | "name" | "price" | "unit" | "variants" | "isAvailable">;
  size?: "sm" | "lg";
};

export function AddToCart({ dish, size = "sm" }: Props) {
  const { add, setOpen } = useCart();
  const options = dish.variants.length ? dish.variants : [{ name: dish.unit, price: dish.price }];
  const [choice, setChoice] = useState(0);
  const [qty, setQty] = useState(1);
  const [done, setDone] = useState(false);
  const selected = options[choice] ?? options[0];

  if (!dish.isAvailable) {
    return <span className="chip bg-cream-200 text-ink-500">Coming soon</span>;
  }

  function onAdd() {
    add(
      {
        id: dish.id,
        slug: dish.slug,
        name: dish.name,
        variant: dish.variants.length ? selected.name : null,
        price: selected.price,
      },
      qty,
    );
    setDone(true);
    setTimeout(() => setDone(false), 1400);
    if (size === "lg") setOpen(true);
  }

  if (size === "lg") {
    return (
      <div className="space-y-4">
        {dish.variants.length > 1 && (
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Choose portion">
            {options.map((o, i) => (
              <button
                key={o.name}
                type="button"
                role="radio"
                aria-checked={i === choice}
                onClick={() => setChoice(i)}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition ${
                  i === choice ? "border-maroon-600 bg-maroon-600 text-cream-50" : "border-cream-300 bg-white text-ink-700 hover:border-maroon-400"
                }`}
              >
                {o.name} · {npr(o.price)}
              </button>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <div className="flex items-center rounded-full border border-cream-300 bg-white">
            <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Decrease quantity">
              −
            </button>
            <span className="w-8 text-center font-semibold" aria-live="polite">
              {qty}
            </span>
            <button type="button" className="h-11 w-11 text-lg" onClick={() => setQty((q) => Math.min(99, q + 1))} aria-label="Increase quantity">
              +
            </button>
          </div>
          <button type="button" onClick={onAdd} className="btn-primary flex-1 py-3.5 text-base">
            {done ? <Check className="h-5 w-5" /> : <Plus className="h-5 w-5" />}
            {done ? "Added" : `Add to order · ${npr(selected.price * qty)}`}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex items-center gap-2 ${dish.variants.length > 1 ? "w-full" : ""}`}>
      {dish.variants.length > 1 && (
        <select
          aria-label={`Portion for ${dish.name}`}
          value={choice}
          onChange={(e) => setChoice(Number(e.target.value))}
          className="h-10 min-w-0 flex-1 rounded-full border border-cream-300 bg-white px-3 text-xs font-medium text-ink-700"
        >
          {options.map((o, i) => (
            <option key={o.name} value={i}>
              {o.name} · {npr(o.price)}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={onAdd}
        aria-label={`Add ${dish.name} to order`}
        className={`inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${
          done ? "bg-leaf-600 text-white" : "bg-maroon-600 text-cream-50 hover:bg-maroon-700"
        }`}
      >
        {done ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
        {done ? "Added" : "Add"}
      </button>
    </div>
  );
}
