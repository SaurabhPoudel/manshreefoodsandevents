"use client";

import { useTransition } from "react";
import { publishRating } from "@/app/admin/after-sale-actions";

export function PublishRating({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => publishRating(id))}
      className="rounded-xl px-3 py-1.5 text-xs font-semibold text-maroon-700 ring-1 ring-cream-300 hover:bg-cream-100 disabled:opacity-50"
    >
      Show on website
    </button>
  );
}
