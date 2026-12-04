"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { sendTestAlert } from "@/app/admin/actions";

export function TestAlertButton({ configured }: { configured: boolean }) {
  const [state, action, pending] = useActionState(sendTestAlert, undefined);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button disabled={pending} className="btn-ghost">
        <Send className="h-4 w-4" /> Send a test alert
      </button>
      {!state && (
        <p className="text-sm text-ink-500">{configured ? "Telegram is connected." : "Telegram is not set up yet."}</p>
      )}
      {state?.error && <p className="text-sm text-maroon-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-leaf-600">{state.message}</p>}
    </form>
  );
}
