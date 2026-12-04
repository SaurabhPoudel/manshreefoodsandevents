"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setOrderStatus } from "@/app/admin/actions";
import type { OrderStatus } from "@/lib/orders";
import { CancelOrderButton } from "./cancel-order";
import { nextKitchenStep } from "@/lib/order-labels";

export function OrderActions({
  id,
  number,
  status,
  fulfilment,
  reasons,
}: {
  id: string;
  number: string;
  status: OrderStatus;
  fulfilment: "delivery" | "pickup" | "dine_in";
  reasons: string[];
}) {
  const [pending, start] = useTransition();
  // From the order list, new orders are confirmed first; after that the steps match the kitchen screen.
  const step = status === "new" ? { to: "confirmed" as OrderStatus, label: "Confirm" } : nextKitchenStep(status, fulfilment);
  return (
    <div className="flex items-center gap-2">
      {pending && <Loader2 className="h-4 w-4 animate-spin text-ink-500" />}
      {status !== "cancelled" && status !== "delivered" && (
        <CancelOrderButton id={id} number={number} reasons={reasons} />
      )}
      {step && (
        <button type="button" disabled={pending} onClick={() => start(() => setOrderStatus(id, step.to))} className="btn-primary px-4 py-2">
          {step.label}
        </button>
      )}
    </div>
  );
}
