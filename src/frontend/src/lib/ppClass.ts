import type { DateTime, PpClassOption } from "@/backend";

/**
 * The default store zone, matching the backend's `defaultTimeZone`. Used when a
 * caller has no store info yet so a P&P class still reads in store time.
 */
const DEFAULT_STORE_TIME_ZONE = "America/Chicago";

/** The fields of a P&P class the formatters read. */
export interface PpClassLike {
  name: string;
  start: DateTime;
  end?: DateTime;
}

/**
 * Whether a P&P class is a make-up class. The backend names a make-up class
 * with "make-up" (or "makeup") in its name, so the marker is derived from the
 * name rather than a separate stored flag.
 */
export function isMakeUpPpClass(name: string): boolean {
  return /make[\s-]?up/i.test(name);
}

/** The weekday, month and day parts of an instant in the store time zone. */
interface StoreDateParts {
  weekday: string;
  month: string;
  day: string;
}

/** Read the weekday, month and day of `date` in `timeZone`. */
function storeDateParts(date: Date, timeZone: string): StoreDateParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    month: "short",
    day: "numeric",
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    weekday: get("weekday"),
    month: get("month"),
    day: get("day"),
  };
}

/** The hour, minute and day period of `date` in `timeZone`, 12-hour clock. */
interface StoreTimeParts {
  hour: number;
  minute: number;
  /** The day period exactly as Intl formats it: "AM" or "PM". */
  dayPeriod: string;
}

/**
 * Read the hour, minute and day period of `date` in `timeZone` on a 12-hour
 * clock. The day period comes straight from Intl's `dayPeriod` part, so AM/PM
 * always matches the formatted store-time hour instead of being re-derived from
 * a 24-hour value.
 */
function storeTimeParts(date: Date, timeZone: string): StoreTimeParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).formatToParts(date);
  const get = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  return {
    hour: Number(get("hour")) % 12 || 12,
    minute: Number(get("minute")),
    dayPeriod: get("dayPeriod").toUpperCase(),
  };
}

/** Convert a backend `DateTime` (nanoseconds) to a JS Date, or null. */
function dateTimeToDate(value: DateTime): Date | null {
  const date = new Date(Number(value / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Format a time in the store time zone. `withMinutes` keeps the minutes
 * (`11:00 AM`); without it a whole hour drops the minutes (`11 AM`).
 */
function formatStoreTime(
  date: Date,
  timeZone: string,
  withMinutes: boolean,
): string {
  const { hour, minute, dayPeriod } = storeTimeParts(date, timeZone);
  if (!withMinutes && minute === 0) {
    return `${hour} ${dayPeriod}`;
  }
  return `${hour}:${String(minute).padStart(2, "0")} ${dayPeriod}`;
}

/**
 * Format a P&P class as day, date and time range in store time, for example
 * `Sat, Jan 16 · 11:00 AM - 1:00 PM`. A make-up class is marked with
 * `(Make-up)`. When the class has no end time only the start is shown. Falls
 * back to the class name when the start is invalid.
 */
export function formatPpClass(ppClass: PpClassLike, timeZone?: string): string {
  const zone = timeZone || DEFAULT_STORE_TIME_ZONE;
  const start = dateTimeToDate(ppClass.start);
  if (!start) return ppClass.name;
  const { weekday, month, day } = storeDateParts(start, zone);
  const startTime = formatStoreTime(start, zone, true);
  const end = ppClass.end !== undefined ? dateTimeToDate(ppClass.end) : null;
  const range = end
    ? `${startTime} - ${formatStoreTime(end, zone, true)}`
    : startTime;
  const base = `${weekday}, ${month} ${day} · ${range}`;
  return isMakeUpPpClass(ppClass.name) ? `${base} (Make-up)` : base;
}

/**
 * Format a P&P class in the short form used on the roadie card and the Roster,
 * for example `P&P: Sat Jan 16, 11 AM`. A make-up class is marked with
 * `(Make-up)`. Falls back to `P&P` when the start is invalid.
 */
export function formatPpClassShort(
  ppClass: PpClassLike,
  timeZone?: string,
): string {
  const zone = timeZone || DEFAULT_STORE_TIME_ZONE;
  const start = dateTimeToDate(ppClass.start);
  if (!start) return "P&P";
  const { weekday, month, day } = storeDateParts(start, zone);
  const time = formatStoreTime(start, zone, false);
  const base = `P&P: ${weekday} ${month} ${day}, ${time}`;
  return isMakeUpPpClass(ppClass.name) ? `${base} (Make-up)` : base;
}

/**
 * Whether a P&P class has already started, compared against `now` in the store
 * time zone. A class is past once its start instant is at or before `now`.
 */
export function isPastPpClass(ppClass: PpClassLike, now: Date): boolean {
  const start = dateTimeToDate(ppClass.start);
  if (!start) return false;
  return start.getTime() <= now.getTime();
}

/**
 * The full P&P class label in store time, with `(past)` appended when the class
 * has already started. Used wherever a roadie's class stays visible after its
 * date passes (the Roster line, the roadie card's P&P control and the approval
 * card).
 */
export function formatPpClassWithPast(
  ppClass: PpClassLike,
  timeZone: string | undefined,
  pastLabel: string,
  now: Date = new Date(),
): string {
  const base = formatPpClass(ppClass, timeZone);
  return isPastPpClass(ppClass, now) ? `${base} ${pastLabel}` : base;
}

/**
 * The short P&P class label in store time, with `(past)` appended when the
 * class has already started. Used on the Roster line and the Roster filter.
 */
export function formatPpClassShortWithPast(
  ppClass: PpClassLike,
  timeZone: string | undefined,
  pastLabel: string,
  now: Date = new Date(),
): string {
  const base = formatPpClassShort(ppClass, timeZone);
  return isPastPpClass(ppClass, now) ? `${base} ${pastLabel}` : base;
}

/**
 * The seats-left label for a P&P class option, for example `3 seats left` or
 * `Full`. A class with no seats left reads `Full`.
 */
export function ppClassSeatsLabel(option: PpClassOption): string {
  const left = Number(option.seatsLeft);
  if (left <= 0) return "Full";
  return left === 1 ? "1 seat left" : `${left} seats left`;
}
