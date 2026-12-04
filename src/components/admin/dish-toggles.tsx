"use client";

import { useOptimistic, useTransition } from "react";
import { toggleDish } from "@/app/admin/actions";

export function DishToggles({ id, isAvailable, isBestseller }: { id: string; isAvailable: boolean; isBestseller: boolean }) {
  const [, start] = useTransition();
  const [state, set] = useOptimistic({ isAvailable, isBestseller });
  const flip = (field: "isAvailable" | "isBestseller") =>
    start(async () => {
      set((s) => ({ ...s, [field]: !s[field] }));
      await toggleDish(id, field);
    });
  return (
    <div className="flex gap-2">
      <button
        type="button"
        onClick={() => flip("isAvailable")}
        className={`chip px-3 py-1.5 ${state.isAvailable ? "bg-green-50 text-leaf-600" : "bg-cream-200 text-ink-500"}`}
        aria-pressed={state.isAvailable}
      >
        {state.isAvailable ? "Available" : "Sold out"}
      </button>
      <button
        type="button"
        onClick={() => flip("isBestseller")}
        className={`chip px-3 py-1.5 ${state.isBestseller ? "bg-brass-100 text-brass-600" : "bg-cream-200 text-ink-500"}`}
        aria-pressed={state.isBestseller}
      >
        {state.isBestseller ? "★ Bestseller" : "☆ Bestseller"}
      </button>
    </div>
  );
}
