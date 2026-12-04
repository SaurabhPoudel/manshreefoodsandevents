"use client";

/**
 * Printing on this device. Printers are plugged into one tablet or PC, so the choice of printer and the
 * auto-print switches are saved in this browser, not in the shared site settings.
 *
 * - "browser": the normal print dialog (any printer the device has, including Wi-Fi/AirPrint and network
 *   thermal printers with a driver). Chrome started with --kiosk-printing prints without the dialog.
 * - "usb": WebUSB, straight to a USB thermal printer (Chrome/Edge on Android, ChromeOS, Mac, Linux; on Windows
 *   only when the printer uses the WinUSB driver).
 * - "serial": Web Serial, for USB-serial printers and Bluetooth printers paired in Windows/Mac as a COM port.
 * - "bluetooth": Web Bluetooth, for Bluetooth LE thermal printers (Chrome on Android and desktop).
 */
import { encodeSlip, drawerKick } from "./escpos";
import { toRows, type Columns, type Line } from "./layout";

export type Transport = "browser" | "usb" | "serial" | "bluetooth";

export type PrinterPrefs = {
  transport: Transport;
  cols: Columns;
  baudRate: number;
  /** Kitchen screen prints a ticket for every new order that arrives. */
  autoKitchen: boolean;
  /** Counter prints a kitchen ticket when an order is placed there. */
  counterKitchenTicket: boolean;
  /** Counter prints the customer receipt as soon as a bill is paid. */
  autoReceipt: boolean;
  /** Open the cash drawer when a cash payment is taken. */
  drawerOnCash: boolean;
  copies: number;
  deviceName: string;
};

export const DEFAULT_PREFS: PrinterPrefs = {
  transport: "browser",
  cols: 48,
  baudRate: 9600,
  autoKitchen: false,
  counterKitchenTicket: false,
  autoReceipt: false,
  drawerOnCash: false,
  copies: 1,
  deviceName: "",
};

const KEY = "printer.prefs.v1";
const PRINTED_KEY = "printer.printed.v1";

export function loadPrefs(): PrinterPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}

export function savePrefs(p: PrinterPrefs) {
  localStorage.setItem(KEY, JSON.stringify(p));
  window.dispatchEvent(new Event("printer-prefs"));
}

/** Remembers which orders this device already auto-printed, so a page reload never prints them twice. */
export function claimAutoPrint(orderId: string): boolean {
  let ids: string[] = [];
  try {
    ids = JSON.parse(localStorage.getItem(PRINTED_KEY) || "[]");
  } catch {
    /* start fresh */
  }
  if (ids.includes(orderId)) return false;
  localStorage.setItem(PRINTED_KEY, JSON.stringify([...ids, orderId].slice(-300)));
  return true;
}

let support: Record<Transport, boolean> | null = null;
/** Which ways of printing this browser offers (cached, so it is a stable value for React). */
export function supported(): Record<Transport, boolean> {
  if (support) return support;
  const n = navigator as AnyNav;
  return (support = { browser: true, usb: "usb" in n, serial: "serial" in n, bluetooth: "bluetooth" in n });
}

// Minimal typings for the device APIs (not yet in TypeScript's DOM library).
type UsbEndpoint = { direction: "in" | "out"; type: string; endpointNumber: number };
type UsbDevice = {
  productName?: string;
  opened: boolean;
  configuration: { configurationValue: number } | null;
  configurations: { configurationValue: number; interfaces: { interfaceNumber: number; claimed: boolean; alternate: { interfaceClass: number; endpoints: UsbEndpoint[] } }[] }[];
  open(): Promise<void>;
  selectConfiguration(v: number): Promise<void>;
  claimInterface(n: number): Promise<void>;
  transferOut(ep: number, data: BufferSource): Promise<unknown>;
};
type SerialPort = { open(o: { baudRate: number }): Promise<void>; writable: WritableStream<Uint8Array> | null; getInfo(): { usbProductId?: number } };
type GattChar = { properties: { write: boolean; writeWithoutResponse: boolean }; writeValueWithoutResponse?(d: BufferSource): Promise<void>; writeValue(d: BufferSource): Promise<void> };
type BtDevice = {
  name?: string;
  gatt?: { connected: boolean; connect(): Promise<{ getPrimaryServices(): Promise<{ getCharacteristics(): Promise<GattChar[]> }[]> }> };
};
type AnyNav = Navigator & {
  usb?: { requestDevice(o: { filters: object[] }): Promise<UsbDevice>; getDevices(): Promise<UsbDevice[]> };
  serial?: { requestPort(): Promise<SerialPort>; getPorts(): Promise<SerialPort[]> };
  bluetooth?: { requestDevice(o: object): Promise<BtDevice>; getDevices?(): Promise<BtDevice[]> };
};
const nav = () => navigator as AnyNav;

/** Services used by common Bluetooth LE receipt printers (generic "18F0", ISSC/Microchip, and FFxx clones). */
const BT_SERVICES = [
  "000018f0-0000-1000-8000-00805f9b34fb",
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
  "0000ffe0-0000-1000-8000-00805f9b34fb",
  "0000ae30-0000-1000-8000-00805f9b34fb",
];

type Conn = { name: string; write(data: Uint8Array): Promise<void> };
let conn: Conn | null = null;
let btDevice: BtDevice | null = null;

async function usbConn(d: UsbDevice): Promise<Conn> {
  if (!d.opened) await d.open();
  if (!d.configuration) await d.selectConfiguration(d.configurations[0].configurationValue);
  const cfg = d.configurations.find((c) => c.configurationValue === d.configuration?.configurationValue) ?? d.configurations[0];
  // Prefer the printer-class interface (7), else any interface with a bulk OUT endpoint.
  const ifaces = [...cfg.interfaces].sort((a, b) => Number(b.alternate.interfaceClass === 7) - Number(a.alternate.interfaceClass === 7));
  for (const i of ifaces) {
    const ep = i.alternate.endpoints.find((e) => e.direction === "out" && e.type === "bulk");
    if (!ep) continue;
    if (!i.claimed) await d.claimInterface(i.interfaceNumber);
    return {
      name: d.productName || "USB printer",
      write: async (data) => {
        for (let i = 0; i < data.length; i += 4096) await d.transferOut(ep.endpointNumber, data.slice(i, i + 4096));
      },
    };
  }
  throw new Error("This USB device has no printer connection. Is it a receipt printer?");
}

async function serialConn(p: SerialPort, baudRate: number): Promise<Conn> {
  if (!p.writable) await p.open({ baudRate });
  return {
    name: "Serial printer",
    write: async (data) => {
      const w = p.writable!.getWriter();
      try {
        await w.write(data);
      } finally {
        w.releaseLock();
      }
    },
  };
}

async function btConn(d: BtDevice): Promise<Conn> {
  const server = await d.gatt!.connect();
  for (const s of await server.getPrimaryServices()) {
    const ch = (await s.getCharacteristics()).find((c) => c.properties.writeWithoutResponse || c.properties.write);
    if (!ch) continue;
    return {
      name: d.name || "Bluetooth printer",
      write: async (data) => {
        // BLE packets are small; send in chunks and pace them so cheap printers don't drop bytes.
        for (let i = 0; i < data.length; i += 180) {
          const chunk = data.slice(i, i + 180);
          if (ch.properties.writeWithoutResponse && ch.writeValueWithoutResponse) await ch.writeValueWithoutResponse(chunk);
          else await ch.writeValue(chunk);
          await new Promise((r) => setTimeout(r, 15));
        }
      },
    };
  }
  throw new Error("This Bluetooth device doesn't accept print data.");
}

/** Asks the browser to pick a printer. Must run from a tap or click. */
export async function pairPrinter(prefs: PrinterPrefs): Promise<string> {
  conn = null;
  if (prefs.transport === "usb") {
    const d = await nav().usb!.requestDevice({ filters: [] });
    conn = await usbConn(d);
  } else if (prefs.transport === "serial") {
    const p = await nav().serial!.requestPort();
    conn = await serialConn(p, prefs.baudRate);
  } else if (prefs.transport === "bluetooth") {
    btDevice = await nav().bluetooth!.requestDevice({ acceptAllDevices: true, optionalServices: BT_SERVICES });
    conn = await btConn(btDevice);
  } else return "Browser printing";
  return conn.name;
}

/** Reconnects to a printer this browser was already allowed to use, without asking. */
async function connection(prefs: PrinterPrefs): Promise<Conn> {
  if (conn) return conn;
  if (prefs.transport === "usb") {
    const [d] = (await nav().usb?.getDevices()) ?? [];
    if (d) return (conn = await usbConn(d));
  } else if (prefs.transport === "serial") {
    const [p] = (await nav().serial?.getPorts()) ?? [];
    if (p) return (conn = await serialConn(p, prefs.baudRate));
  } else if (prefs.transport === "bluetooth") {
    const d = btDevice ?? ((await nav().bluetooth?.getDevices?.()) ?? [])[0];
    if (d) return (conn = await btConn(d));
  }
  throw new NeedsPairing();
}

export class NeedsPairing extends Error {
  constructor() {
    super("Printer not connected. Open Printer setup and tap Connect printer.");
  }
}

/** Prints through the browser's print dialog, using a temporary slip that matches the paper width. */
export function printInBrowser(lines: Line[], cols: number, copies = 1) {
  const rows = toRows(lines, cols);
  const mm = cols <= 32 ? 58 : 80;
  const host = document.createElement("div");
  host.id = "print-slip";
  const style = document.createElement("style");
  style.textContent = `
    #print-slip { display: none; }
    @media print {
      @page { size: ${mm}mm auto; margin: 2mm; }
      body > *:not(#print-slip) { display: none !important; }
      html, body { background: #fff !important; }
      #print-slip { display: block; color: #000; font: 12px/1.35 ui-monospace, "Courier New", monospace; width: ${mm - 6}mm; }
      #print-slip .slip { break-after: page; }
      #print-slip .slip:last-child { break-after: auto; }
      #print-slip pre { margin: 0; white-space: pre; font: inherit; overflow: hidden; }
      #print-slip .b { font-weight: 700; }
      #print-slip .big { font-size: 20px; line-height: 1.25; font-weight: 700; }
    }`;
  for (let c = 0; c < Math.max(1, copies); c++) {
    const slip = document.createElement("div");
    slip.className = "slip";
    for (const r of rows) {
      const pre = document.createElement("pre");
      if (r.bold) pre.className = "b";
      if (r.big) pre.className = "big";
      pre.textContent = r.text || " ";
      slip.appendChild(pre);
    }
    host.appendChild(slip);
  }
  host.appendChild(style);
  document.body.appendChild(host);
  const done = () => {
    host.remove();
    window.removeEventListener("afterprint", done);
  };
  window.addEventListener("afterprint", done);
  window.print();
  setTimeout(done, 60_000);
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Prints a slip with this device's printer. Prints run one at a time.
 * If a direct printer fails, the error is thrown so the screen can offer the browser dialog instead.
 */
export function printSlip(lines: Line[], opts: { openDrawer?: boolean; copies?: number } = {}): Promise<void> {
  const prefs = loadPrefs();
  const copies = opts.copies ?? prefs.copies;
  const job = queue.then(async () => {
    if (prefs.transport === "browser") return printInBrowser(lines, prefs.cols, copies);
    const c = await connection(prefs);
    try {
      for (let i = 0; i < Math.max(1, copies); i++) await c.write(encodeSlip(lines, prefs.cols, { openDrawer: opts.openDrawer && i === 0 }));
    } catch (e) {
      conn = null; // unplugged or asleep: reconnect next time
      throw e;
    }
  });
  queue = job.catch(() => {});
  return job;
}

/** Opens the cash drawer wired to the receipt printer. */
export async function openDrawer(): Promise<void> {
  const prefs = loadPrefs();
  if (prefs.transport === "browser") throw new Error("The cash drawer needs a printer connected by USB, serial or Bluetooth.");
  const c = await connection(prefs);
  await c.write(Uint8Array.from([0x1b, 0x40, ...drawerKick()]));
}
