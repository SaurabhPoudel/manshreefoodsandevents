"use client";

import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { printKitchenTicket, printReceipt } from "@/lib/printing/jobs";

/** Print buttons on the order page, using this device's printer (Printer setup). */
export function OrderPrintButtons({ orderId, paid, billNumber, token }: { orderId: string; paid: boolean; billNumber: string | null; token: string }) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const run = (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    fn()
      .catch((e: Error) => setError(e.message))
      .finally(() => setBusy(null));
  };
  return (
    <div className="mt-3 grid gap-2">
      {paid && (
        <button type="button" className="btn-ghost w-full py-2" disabled={!!busy} onClick={() => run("r", () => printReceipt(orderId))}>
          {busy === "r" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print receipt{billNumber ? ` · ${billNumber}` : ""}
        </button>
      )}
      <button type="button" className="btn-ghost w-full py-2" disabled={!!busy} onClick={() => run("k", () => printKitchenTicket(orderId))}>
        {busy === "k" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Printer className="h-4 w-4" />} Print kitchen ticket
      </button>
      {paid && (
        <a href={`/receipt/${token}`} target="_blank" rel="noopener" className="text-center text-sm text-maroon-600 hover:underline">
          Open receipt page (A4 or PDF)
        </a>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}{" "}
          <a href="/admin/printer" className="underline">
            Printer setup
          </a>
        </p>
      )}
    </div>
  );
}
