import { describe, expect, it } from "vitest";
import { cashSuggestions, fulfilmentLabel, nextKitchenStep, vatBreakdown } from "./order-labels";

describe("order labels", () => {
  it("splits VAT out of an inclusive total", () => {
    expect(vatBreakdown(1130, 13)).toEqual({ taxable: 1000, vat: 130 });
    const { taxable, vat } = vatBreakdown(350, 13);
    expect(taxable).toBe(309.73);
    expect(Math.round((taxable + vat) * 100)).toBe(35000);
  });
  it("offers exact cash and round notes", () => {
    expect(cashSuggestions(350)).toEqual([350, 400, 500, 1000]);
    expect(cashSuggestions(1000)).toEqual([1000]);
  });
  it("words kitchen steps by order type", () => {
    expect(nextKitchenStep("preparing", "dine_in")?.label).toBe("Ready to serve");
    expect(nextKitchenStep("ready", "dine_in")?.label).toBe("Served");
    expect(nextKitchenStep("preparing", "delivery")?.to).toBe("out_for_delivery");
    expect(fulfilmentLabel("dine_in", "T4")).toBe("Dine-in · T4");
  });
});
