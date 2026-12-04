"use client";

import { useTransition } from "react";
import { Trash2 } from "lucide-react";

export function DeleteButton({ onDelete, label }: { onDelete: () => Promise<void>; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => confirm(`Delete ${label}?`) && start(onDelete)}
      className="rounded-xl p-2.5 text-ink-500 hover:bg-maroon-50 hover:text-maroon-600"
      aria-label={`Delete ${label}`}
    >
      <Trash2 className="h-4 w-4" />
    </button>
  );
}
