"use client";

import { useState, useSyncExternalStore } from "react";
import { Bluetooth, Cable, Inbox, Loader2, Printer, Usb } from "lucide-react";
import { COLUMN_CHOICES, testPage, type Columns } from "@/lib/printing/layout";
import { openDrawer, pairPrinter, printSlip, savePrefs, supported, type PrinterPrefs, type Transport } from "@/lib/printing/printer";
import { usePrinterPrefs } from "@/lib/printing/use-prefs";
import { Field, Panel } from "./ui";

const TRANSPORTS: { value: Transport; label: string; hint: string; icon: typeof Usb }[] = [
  { value: "browser", label: "Print dialog", hint: "Any printer this device can already print to (Wi-Fi, AirPrint, or a printer with its driver installed).", icon: Printer },
  { value: "usb", label: "USB cable", hint: "Thermal printer plugged straight into this device. Works in Chrome on Android tablets, Mac, Linux and Chromebooks.", icon: Usb },
  { value: "bluetooth", label: "Bluetooth", hint: "Bluetooth thermal printer. Works in Chrome on Android and computers. Turn the printer on before connecting.", icon: Bluetooth },
  { value: "serial", label: "Serial / COM port", hint: "Printers that show up as a COM port, including Bluetooth printers paired in Windows.", icon: Cable },
];

export function PrinterSetup({ shopName, role }: { shopName: string; role: string }) {
  const prefs = usePrinterPrefs();
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const can = useSyncExternalStore(() => () => {}, supported, () => ({ browser: true, usb: false, serial: false, bluetooth: false }));
  const set = (patch: Partial<PrinterPrefs>) => savePrefs({ ...prefs, ...patch });
  const counter = role !== "kitchen";

  async function run(key: string, fn: () => Promise<string | void>) {
    setBusy(key);
    setMsg(null);
    try {
      const text = await fn();
      setMsg({ ok: true, text: text || "Done." });
    } catch (e) {
      const err = e as Error;
      setMsg({ ok: false, text: err.name === "NotFoundError" ? "No printer was chosen." : err.message || "Printing failed." });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Panel title="How this device prints">
        <div className="grid gap-3">
          {TRANSPORTS.map((t) => {
            const ok = can[t.value];
            return (
              <label
                key={t.value}
                className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${prefs.transport === t.value ? "border-maroon-600 bg-maroon-50" : "border-cream-300"} ${ok ? "" : "opacity-50"}`}
              >
                <input
                  type="radio"
                  name="transport"
                  value={t.value}
                  disabled={!ok}
                  checked={prefs.transport === t.value}
                  onChange={() => set({ transport: t.value, deviceName: "" })}
                  className="mt-1 h-4 w-4 accent-maroon-600"
                />
                <t.icon className="mt-0.5 h-5 w-5 shrink-0 text-brass-500" />
                <span>
                  <span className="font-semibold text-ink-900">{t.label}</span>
                  <span className="block text-sm text-ink-500">{ok ? t.hint : "This browser can't do this. Use Chrome or Edge."}</span>
                </span>
              </label>
            );
          })}
        </div>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <Field label="Paper width">
            <select className="input" value={prefs.cols} onChange={(e) => set({ cols: Number(e.target.value) as Columns })}>
              {COLUMN_CHOICES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </Field>
          {prefs.transport === "serial" && (
            <Field label="Speed (baud rate)" hint="Check the printer's self-test slip. 9600 is most common.">
              <select className="input" value={prefs.baudRate} onChange={(e) => set({ baudRate: Number(e.target.value) })}>
                {[9600, 19200, 38400, 57600, 115200].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
            </Field>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
          {prefs.transport !== "browser" && (
            <button
              type="button"
              className="btn-primary"
              disabled={!!busy}
              onClick={() =>
                run("pair", async () => {
                  const name = await pairPrinter(prefs);
                  set({ deviceName: name });
                  return `Connected to ${name}.`;
                })
              }
            >
              {busy === "pair" && <Loader2 className="h-4 w-4 animate-spin" />} Connect printer
            </button>
          )}
          <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => run("test", async () => { await printSlip(testPage(shopName, prefs.cols), { copies: 1 }); return "Test page sent."; })}>
            {busy === "test" && <Loader2 className="h-4 w-4 animate-spin" />} <Printer className="h-4 w-4" /> Print test page
          </button>
          {counter && prefs.transport !== "browser" && (
            <button type="button" className="btn-ghost" disabled={!!busy} onClick={() => run("drawer", async () => { await openDrawer(); return "Drawer signal sent."; })}>
              <Inbox className="h-4 w-4" /> Open cash drawer
            </button>
          )}
        </div>
        {prefs.deviceName && <p className="mt-3 text-sm text-ink-500">Last connected: {prefs.deviceName}</p>}
        {msg && (
          <p role="status" className={`mt-3 text-sm ${msg.ok ? "text-leaf-600" : "text-red-700"}`}>
            {msg.text}
          </p>
        )}
      </Panel>

      <Panel title="What prints automatically">
        <div className="grid gap-4">
          <Check
            checked={prefs.autoKitchen}
            onChange={(v) => set({ autoKitchen: v })}
            label="Kitchen screen: print a ticket for every new order"
            hint="Turn this on only on the device next to the kitchen printer, so tickets don't print twice."
          />
          {counter && (
            <>
              <Check
                checked={prefs.counterKitchenTicket}
                onChange={(v) => set({ counterKitchenTicket: v })}
                label="Counter: print a kitchen ticket when an order is placed"
                hint="Use this when the counter printer also serves the kitchen."
              />
              <Check checked={prefs.autoReceipt} onChange={(v) => set({ autoReceipt: v })} label="Counter: print the receipt as soon as a bill is paid" />
              <Check
                checked={prefs.drawerOnCash}
                onChange={(v) => set({ drawerOnCash: v })}
                disabled={prefs.transport === "browser"}
                label="Open the cash drawer on cash payments"
                hint="The drawer plugs into the back of the receipt printer. Needs USB, Bluetooth or serial printing."
              />
            </>
          )}
          <Field label="Copies of each ticket">
            <select className="input max-w-32" value={prefs.copies} onChange={(e) => set({ copies: Number(e.target.value) })}>
              {[1, 2, 3].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </Field>
        </div>
        <div className="mt-6 rounded-xl bg-cream-100 p-4 text-sm text-ink-700">
          <p className="font-semibold text-ink-900">Tips</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>With the print dialog, Chrome asks before every print. To print silently on a counter or kitchen PC, start Chrome with the <code>--kiosk-printing</code> option.</li>
            <li>Direct printing (USB, Bluetooth, serial) prints in English letters only. Nepali text prints as “?”, so use the print dialog for Nepali menus.</li>
            <li>On Windows, a USB printer with its own driver can&apos;t be used directly. Use the print dialog, or pair it as a COM port.</li>
            <li>After the device restarts, Bluetooth printers may need Connect printer again.</li>
          </ul>
        </div>
      </Panel>
    </div>
  );
}

function Check({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  return (
    <label className={`flex gap-3 ${disabled ? "opacity-50" : "cursor-pointer"}`}>
      <input type="checkbox" checked={checked && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-maroon-600" />
      <span>
        <span className="font-medium text-ink-900">{label}</span>
        {hint && <span className="block text-sm text-ink-500">{hint}</span>}
      </span>
    </label>
  );
}
