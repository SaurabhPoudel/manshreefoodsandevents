"use client";

import { useTransition } from "react";
import { setCouponActive } from "@/app/admin/coupons/actions";

export function CouponToggle({ id, active }: { id: string; active: boolean }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => setCouponActive(id, !active))}
      className="rounded-xl px-3 py-2 text-sm font-semibold text-ink-700 hover:bg-cream-100 disabled:opacity-50"
    >
      {active ? "Switch off" : "Switch on"}
    </button>
  );
}
