import { describe, expect, it } from "vitest";
import { buildSlots, isValidSlot } from "./slots";

const rules = { sameDayCutoff: "16:00", leadTimeMinutes: 90, maxDaysAhead: 2, slotStart: "09:00", slotEnd: "20:00", slotMinutes: 60 };
// 2026-12-04 10:00 Nepal time = 04:15 UTC
const tenAmNepal = Date.UTC(2026, 11, 4, 4, 15);

describe("delivery slots", () => {
  it("skips slots inside the lead time today", () => {
    const today = buildSlots(rules, tenAmNepal).filter((s) => s.day === "Today");
    expect(today[0].value).toBe("2026-12-04T12:00:00+05:45");
  });

  it("drops today after the same-day cut-off", () => {
    const fivePmNepal = Date.UTC(2026, 11, 4, 11, 15);
    const slots = buildSlots(rules, fivePmNepal);
    expect(slots.some((s) => s.day === "Today")).toBe(false);
    expect(slots[0].value).toBe("2026-12-05T09:00:00+05:45");
  });

  it("validates only offered slots", () => {
    expect(isValidSlot(rules, "2026-12-05T09:00:00+05:45", tenAmNepal)).toBe(true);
    expect(isValidSlot(rules, "2026-12-04T10:00:00+05:45", tenAmNepal)).toBe(false);
    expect(isValidSlot(rules, "2026-12-09T10:00:00+05:45", tenAmNepal)).toBe(false);
  });
});
