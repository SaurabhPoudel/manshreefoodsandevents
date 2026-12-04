/**
 * Delivery time slots in the business's local time (REGION.utcOffsetMinutes).
 * Shared by the checkout form and the server so both agree on what is valid.
 */
import { REGION } from "./region";

export const NEPAL_OFFSET_MIN = REGION.utcOffsetMinutes;

export type SlotRules = {
  sameDayCutoff: string;
  leadTimeMinutes: number;
  maxDaysAhead: number;
  slotStart: string;
  slotEnd: string;
  slotMinutes: number;
};

export type Slot = { value: string; day: string; label: string };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
};

const pad = (n: number) => String(n).padStart(2, "0");

/** "Nepal wall clock" as a Date whose UTC fields hold Nepal local time. */
function nepalClock(nowMs: number) {
  return new Date(nowMs + NEPAL_OFFSET_MIN * 60_000);
}

function label12(min: number) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  const suffix = h >= 12 ? "pm" : "am";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${m ? `:${pad(m)}` : ""} ${suffix}`;
}

export function slotValue(ymd: string, min: number) {
  return `${ymd}T${pad(Math.floor(min / 60))}:${pad(min % 60)}:00${REGION.offsetSuffix}`;
}

export function buildSlots(rules: SlotRules, nowMs: number): Slot[] {
  const now = nepalClock(nowMs);
  const nowMin = now.getUTCHours() * 60 + now.getUTCMinutes();
  const start = toMin(rules.slotStart);
  const end = toMin(rules.slotEnd);
  const step = Math.max(15, rules.slotMinutes);
  const slots: Slot[] = [];
  for (let d = 0; d <= rules.maxDaysAhead; d++) {
    const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + d));
    const ymd = `${day.getUTCFullYear()}-${pad(day.getUTCMonth() + 1)}-${pad(day.getUTCDate())}`;
    if (d === 0 && nowMin >= toMin(rules.sameDayCutoff)) continue;
    const dayLabel =
      d === 0
        ? "Today"
        : d === 1
          ? "Tomorrow"
          : new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(day);
    for (let m = start; m + step <= end; m += step) {
      if (d === 0 && m < nowMin + rules.leadTimeMinutes) continue;
      slots.push({ value: slotValue(ymd, m), day: dayLabel, label: `${label12(m)} to ${label12(m + step)}` });
    }
  }
  return slots;
}

export function isValidSlot(rules: SlotRules, value: string, nowMs: number) {
  return buildSlots(rules, nowMs).some((s) => s.value === value);
}
