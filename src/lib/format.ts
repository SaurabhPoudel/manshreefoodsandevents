import { REGION } from "./region";

/** Formats a whole-unit price in the deployment's currency, e.g. "Rs 1,000". */
export function npr(amount: number) {
  return `${REGION.currencySymbol} ${amount.toLocaleString(REGION.numberLocale)}`;
}

export function siteUrl(path = "") {
  const base = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://manshreefoodsandevents.com").replace(/\/$/, "");
  return `${base}${path}`;
}

export function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-");
}

/** @deprecated use REGION.timeZone */
export const NEPAL_TZ = REGION.timeZone;

export function formatDateTime(d: Date | string | null | undefined) {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: NEPAL_TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(d));
}

export function waLink(number: string, text?: string) {
  const n = number.replace(/\D/g, "");
  return `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

/** tel: link with the deployment's country code, for numbers stored without it. */
export function telHref(localNumber: string) {
  return `tel:+${REGION.phoneCountryCode}${localNumber.replace(/\D/g, "")}`;
}
