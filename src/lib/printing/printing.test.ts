import { describe, expect, it } from "vitest";
import { kitchenTicket, pairRows, receipt, toRows, wrap, type ReceiptData } from "./layout";
import { drawerKick, encodeSlip, toPrinterText } from "./escpos";

const order: ReceiptData = {
  shop: { name: "Manshree", legalName: "", address: "Pokhara", phones: ["9856049945"], pan: "123456789", vatRegistered: true, vatRate: 13, footer: "Thank you" },
  order: {
    number: "MS-1001",
    billNumber: "INV-1001",
    status: "delivered",
    source: "pos",
    fulfilment: "pickup",
    tableLabel: null,
    customerName: "Walk-in customer",
    phone: "",
    takenBy: "Owner",
    createdAt: "2026-12-04T10:00:00.000Z",
    paidAt: "2026-12-04T10:00:00.000Z",
    paymentStatus: "paid",
    paymentMethod: "cash",
    subtotal: 1130,
    deliveryFee: 0,
    discount: 0,
    total: 1130,
    amountTendered: 1500,
    cancelReason: null,
  },
  items: [{ name: "Samaybaji Set with Choila and Aalu Tama", variant: "Full", quantity: 2, unitPrice: 565, lineTotal: 1130 }],
};

describe("slip layout", () => {
  it("wraps text to the paper width, splitting long words", () => {
    expect(wrap("Samaybaji with buff choila", 10)).toEqual(["Samaybaji", "with buff", "choila"]);
    expect(wrap("abcdefghijkl", 5)).toEqual(["abcde", "fghij", "kl"]);
  });

  it("puts left and right text on one row, wrapping the left when it is long", () => {
    expect(pairRows("Total", "100.00", 20)).toEqual(["Total         100.00"]);
    const rows = pairRows("A very long dish name here", "1,130", 16);
    expect(rows.at(-1)!.endsWith("1,130")).toBe(true);
    expect(rows.every((r) => r.length <= 16)).toBe(true);
  });

  it("never prints a row wider than the paper", () => {
    for (const cols of [32, 42, 48]) {
      for (const r of toRows(receipt(order, cols), cols)) expect(r.text.length).toBeLessThanOrEqual(r.big ? cols / 2 : cols);
    }
  });

  it("builds a receipt with VAT split and change", () => {
    const text = toRows(receipt(order, 48), 48).map((r) => r.text).join("\n");
    expect(text).toContain("TAX INVOICE");
    expect(text).toContain("INV-1001");
    expect(text).toContain("VAT 13%");
    expect(text).toMatch(/Change\s+370\.00/);
  });

  it("builds a kitchen ticket without prices", () => {
    const t = toRows(
      kitchenTicket({ ...order.order, scheduledFor: null, address: null, zoneName: null, notes: "Less spicy", items: order.items }),
      32,
    ).map((r) => r.text).join("\n");
    expect(t).toContain("KITCHEN ORDER");
    expect(t).toContain("NOTE: Less");
    expect(t).not.toContain("565");
  });
});

describe("ESC/POS", () => {
  it("keeps printable ASCII and simplifies the rest", () => {
    expect(toPrinterText("Café 2× ₹50 — ok")).toBe("Cafe 2x Rs50 - ok");
    expect(toPrinterText("योमरी")).toMatch(/^\?+$/);
  });

  it("starts with reset, ends with cut and optional drawer kick", () => {
    const bytes = encodeSlip([{ kind: "text", text: "Hi" }], 32, { openDrawer: true });
    expect([...bytes.slice(0, 2)]).toEqual([0x1b, 0x40]);
    expect([...bytes.slice(-5)]).toEqual(drawerKick());
    const noDrawer = encodeSlip([{ kind: "text", text: "Hi" }], 32);
    expect([...noDrawer.slice(-4)]).toEqual([0x1d, 0x56, 0x42, 0x00]);
  });
});
