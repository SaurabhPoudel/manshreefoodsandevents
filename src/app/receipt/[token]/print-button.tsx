"use client";

import { useEffect } from "react";
import { Printer } from "lucide-react";

/** Print button for the receipt; with `auto`, opens the print dialog once the page has loaded. */
export function PrintButton({ auto }: { auto: boolean }) {
  useEffect(() => {
    if (!auto) return;
    const t = setTimeout(() => window.print(), 300);
    return () => clearTimeout(t);
  }, [auto]);
  return (
    <div className="no-print mt-5 flex justify-center gap-2 font-sans">
      <button type="button" onClick={() => window.print()} className="btn-primary px-5 py-2.5 text-sm">
        <Printer className="h-4 w-4" /> Print
      </button>
    </div>
  );
}
