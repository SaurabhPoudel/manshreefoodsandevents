"use client";

import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { setOrderStatus } from "@/app/admin/actions";
import type { OrderStatus } from "@/lib/orders";
import { CancelOrderButton } from "./cancel-order";

const nextStep: Record<string, { to: OrderStatus; label: string } | undefined> = {
  new: { to: "confirmed", label: "Confirm" },
  confirmed: { to: "preparing", label: "Start cooking" },
  preparing: { to: "out_for_delivery", label: "Out for delivery" },
  ready: { to: "delivered", label: "Picked up" },
  out_for_delivery: { to: "delivered", label: "Delivered" },
};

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
  fulfilment: "delivery" | "pickup";
  reasons: string[];
}) {
  const [pending, start] = useTransition();
  let step = nextStep[status];
  if (status === "preparing" && fulfilment === "pickup") step = { to: "ready", label: "Ready for pickup" };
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
