import { CURRENCY_META, type CurrencyCode } from "./constants";

/** Convert major currency units (e.g. 150.50) to integer minor units (15050). */
export function toMinorUnits(amount: number): number {
  return Math.round(amount * 100);
}

/** Convert integer minor units (e.g. 15050) to major currency units (150.5). */
export function fromMinorUnits(minor: number): number {
  return minor / 100;
}

/** Convert integer minor units from one supported currency to another. */
export function convertMinorUnits(
  amountMinor: number,
  fromCurrency: string,
  toCurrency: CurrencyCode = "INR"
): number {
  const from = (fromCurrency in CURRENCY_META ? fromCurrency : "INR") as CurrencyCode;
  if (from === toCurrency) return amountMinor;
  const inInr = amountMinor * CURRENCY_META[from].rateToINR;
  return Math.round(inInr / CURRENCY_META[toCurrency].rateToINR);
}

/** Format an integer minor-unit amount in the given currency. */
export function formatMinorCurrency(
  amountMinor: number,
  currency: string = "INR",
  options?: { compact?: boolean; showSign?: boolean }
): string {
  const code = (currency in CURRENCY_META ? currency : "INR") as CurrencyCode;
  const meta = CURRENCY_META[code];
  const value = fromMinorUnits(amountMinor);
  const absValue = Math.abs(value);

  const formatted = new Intl.NumberFormat(meta.locale, {
    style: "currency",
    currency: code,
    notation: options?.compact && absValue >= 100000 ? "compact" : "standard",
    maximumFractionDigits: absValue % 1 === 0 ? 0 : 2,
    minimumFractionDigits: 0,
  }).format(absValue);

  if (amountMinor < 0) return `-${formatted}`;
  if (options?.showSign && amountMinor > 0) return `+${formatted}`;
  return formatted;
}

/** Return YYYY-MM string for a Date in UTC/local-safe YYYY-MM-DD slice. */
export function getMonthKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

/** Parse YYYY-MM into inclusive start and exclusive end Date bounds (UTC midnight). */
export function getMonthBounds(month: string): { start: Date; end: Date } {
  const [yearStr, monthStr] = month.split("-");
  const year = Number(yearStr);
  const monthIdx = Number(monthStr) - 1;
  const start = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, monthIdx + 1, 1, 0, 0, 0, 0));
  return { start, end };
}

/** Format YYYY-MM to human-readable month label like "Nov 2026". */
export function formatMonthLabel(month: string): string {
  const [yearStr, monthStr] = month.split("-");
  const date = new Date(Date.UTC(Number(yearStr), Number(monthStr) - 1, 15));
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

/** Generate recent N month keys ending at current month (newest first). */
export function getRecentMonths(count = 12, anchor: Date = new Date()): string[] {
  const months: string[] = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(anchor.getFullYear(), anchor.getMonth() - i, 1);
    months.push(getMonthKey(d));
  }
  return months;
}

/** Neutralize spreadsheet CSV formula injection and properly quote CSV fields. */
export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
