"use client";

import { useSyncExternalStore } from "react";
import { DEFAULT_PREFS, loadPrefs, type PrinterPrefs } from "./printer";

const subscribe = (cb: () => void) => {
  window.addEventListener("printer-prefs", cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener("printer-prefs", cb);
    window.removeEventListener("storage", cb);
  };
};
let cache: { raw: string | null; prefs: PrinterPrefs } = { raw: null, prefs: DEFAULT_PREFS };
function snapshot(): PrinterPrefs {
  const raw = localStorage.getItem("printer.prefs.v1");
  if (raw !== cache.raw) cache = { raw, prefs: loadPrefs() };
  return cache.prefs;
}

/** This device's printer preferences, kept in sync across tabs. */
export function usePrinterPrefs(): PrinterPrefs {
  return useSyncExternalStore(subscribe, snapshot, () => DEFAULT_PREFS);
}

