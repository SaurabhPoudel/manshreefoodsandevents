/**
 * Per-deployment regional settings. Each client runs with its own env, so a business in
 * another country only changes these values; nothing in the code assumes Nepal.
 * NEXT_PUBLIC_ so the same values reach the browser (checkout slots, kitchen screen).
 */
const offsetToSuffix = (min: number) => {
  const sign = min < 0 ? "-" : "+";
  const a = Math.abs(min);
  return `${sign}${String(Math.floor(a / 60)).padStart(2, "0")}:${String(a % 60).padStart(2, "0")}`;
};

const utcOffsetMinutes = Number(process.env.NEXT_PUBLIC_UTC_OFFSET_MINUTES ?? 345);

export const REGION = {
  /** IANA zone used for displaying dates. */
  timeZone: process.env.NEXT_PUBLIC_TIMEZONE ?? "Asia/Kathmandu",
  /**
   * Fixed offset used for delivery-slot maths. Nepal (and India, UAE, etc.) have no daylight saving;
   * a client in a DST country sets the current offset here.
   */
  utcOffsetMinutes,
  offsetSuffix: offsetToSuffix(utcOffsetMinutes),
  currencySymbol: process.env.NEXT_PUBLIC_CURRENCY_SYMBOL ?? "Rs",
  /** ISO 4217 code for structured data and payments, e.g. NPR, INR, USD. */
  currencyCode: process.env.NEXT_PUBLIC_CURRENCY_CODE ?? "NPR",
  /** Number grouping, e.g. en-IN gives 1,00,000 and en-US gives 100,000. */
  numberLocale: process.env.NEXT_PUBLIC_NUMBER_LOCALE ?? "en-IN",
  /** Mobile numbers: country code stripped before checking, the pattern, and the hint shown on errors. */
  phoneCountryCode: process.env.NEXT_PUBLIC_PHONE_COUNTRY_CODE ?? "977",
  phonePattern: process.env.NEXT_PUBLIC_PHONE_PATTERN ?? "^9\\d{9}$",
  phoneHint: process.env.NEXT_PUBLIC_PHONE_HINT ?? "Enter a 10-digit Nepali mobile number",
} as const;
