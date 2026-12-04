/**
 * ESC/POS encoder: turns a slip layout into bytes that almost every thermal receipt printer understands
 * (Epson, Xprinter, Rongta, Sunmi, Gprinter and the many unbranded 58/80 mm printers sold in Nepal and India).
 */
import { toRows, type Line } from "./layout";

const ESC = 0x1b;
const GS = 0x1d;

/**
 * Thermal printers print in a single-byte code page, so anything outside plain ASCII is simplified:
 * accents are dropped and other scripts (Devanagari included) become "?". The browser print option handles every script.
 */
export function toPrinterText(s: string): string {
  return s
    .replace(/[×✕]/g, "x")
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, "-")
    .replace(/…/g, "...")
    .replace(/₹/g, "Rs")
    .replace(/ /g, " ")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}

export type EncodeOptions = { cut?: boolean; openDrawer?: boolean; feedLines?: number };

/** Builds the bytes for a slip: reset, text rows with bold and big styles, feed, optional cut and cash drawer kick. */
export function encodeSlip(lines: Line[], cols: number, opts: EncodeOptions = {}): Uint8Array {
  const out: number[] = [ESC, 0x40]; // initialise
  const push = (...b: number[]) => out.push(...b);
  for (const row of toRows(lines, cols)) {
    push(ESC, 0x45, row.bold ? 1 : 0); // bold on/off
    push(GS, 0x21, row.big ? 0x11 : 0x00); // double width and height, or normal
    for (const ch of toPrinterText(row.text)) out.push(ch.charCodeAt(0));
    push(0x0a);
  }
  push(ESC, 0x45, 0, GS, 0x21, 0);
  push(ESC, 0x64, opts.feedLines ?? 4); // feed so the last line clears the tear bar
  if (opts.cut !== false) push(GS, 0x56, 0x42, 0x00); // partial cut (ignored by printers without a cutter)
  if (opts.openDrawer) out.push(...drawerKick());
  return Uint8Array.from(out);
}

/** Pulse on the drawer connector (pin 2), the standard RJ11 cash drawer port at the back of the printer. */
export function drawerKick(): number[] {
  return [ESC, 0x70, 0x00, 0x19, 0xfa];
}
