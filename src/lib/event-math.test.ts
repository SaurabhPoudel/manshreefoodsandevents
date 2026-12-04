import { describe, expect, it } from "vitest";
import { depositFor, eventBalance, quoteTotals } from "./event-math";

describe("catering quotes", () => {
  it("adds up lines and caps the discount", () => {
    const lines = [
      { name: "Main course menu", qty: 150, unit: "person", price: 700 },
      { name: "Choila", qty: 2.5, unit: "kg", price: 1500 },
    ];
    expect(quoteTotals(lines, 5000)).toEqual({ subtotal: 108750, discount: 5000, total: 103750 });
    expect(quoteTotals(lines, 999999).total).toBe(0);
  });

  it("rounds the advance up to the nearest 100", () => {
    expect(depositFor(103750, 30)).toBe(31200);
    expect(depositFor(0, 30)).toBe(0);
    expect(depositFor(250, 100)).toBe(250);
  });

  it("tracks what is paid and owed", () => {
    expect(eventBalance({ total: 100000, depositDue: 30000 }, 30000)).toEqual({ paid: 30000, balance: 70000, depositCovered: true });
    expect(eventBalance({ total: 100000, depositDue: 30000 }, 10000).depositCovered).toBe(false);
  });
});
