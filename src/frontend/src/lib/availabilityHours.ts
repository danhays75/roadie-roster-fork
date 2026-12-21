import { type AvailabilityHours, Shift, Weekday } from "@/backend";

/**
 * Availability times are stored as minutes after midnight of the day, with
 * after-midnight values stored as 1440 or more (1:00 AM = 1500). This module
 * formats those values, builds the 30-minute choice list, validates a day's
 * earliest/latest pair and renders the per-day summary line.
 */

/** The fixed Wed–Tue day order used by the availability grid and summaries. */
export const AVAILABILITY_DAY_ORDER: Weekday[] = [
  Weekday.wed,
  Weekday.thu,
  Weekday.fri,
  Weekday.sat,
  Weekday.sun,
  Weekday.mon,
  Weekday.tue,
];

/** 6:00 AM, the earliest start offered. */
export const AVAILABILITY_MIN_MINUTES = 6 * 60;
/** 1:00 AM the next day (1500), the latest finish offered. */
export const AVAILABILITY_MAX_MINUTES = 25 * 60;
/** The step between offered times, in minutes. */
export const AVAILABILITY_STEP_MINUTES = 30;

/** One selectable time in the 30-minute choice list. */
export interface AvailabilityTimeOption {
  /** Minutes after midnight of the day (1440+ is after midnight). */
  minutes: number;
  /** The readable label, e.g. "6:00 AM" or "1:00 AM (closing)". */
  label: string;
}

/**
 * Format stored minutes as a readable time. After-midnight values (1440 or
 * more) read as the next day's early hours: 1440 -> "12:00 AM", 1470 ->
 * "12:30 AM", 1500 -> "1:00 AM (closing)".
 */
export function formatAvailabilityTime(minutes: number): string {
  const m = ((minutes % 1440) + 1440) % 1440;
  const hour24 = Math.floor(m / 60);
  const minute = m % 60;
  const suffix = hour24 < 12 ? "AM" : "PM";
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const mm = minute < 10 ? `0${minute}` : String(minute);
  const base = `${hour12}:${mm} ${suffix}`;
  return minutes >= 1440 ? `${base} (closing)` : base;
}

/** The 30-minute choice list from 6:00 AM through 1:00 AM (closing). */
export function buildAvailabilityTimeOptions(): AvailabilityTimeOption[] {
  const options: AvailabilityTimeOption[] = [];
  for (
    let minutes = AVAILABILITY_MIN_MINUTES;
    minutes <= AVAILABILITY_MAX_MINUTES;
    minutes += AVAILABILITY_STEP_MINUTES
  ) {
    options.push({ minutes, label: formatAvailabilityTime(minutes) });
  }
  return options;
}

/**
 * Whether a latest finish is later than an earliest start. After-midnight
 * values count as later, so 10:00 AM (600) to 1:00 AM (1500) is valid.
 */
export function isLatestAfterEarliest(
  earliestStart: number,
  latestEnd: number,
): boolean {
  return latestEnd > earliestStart;
}

/** The stored hours for one day, or undefined when no times were given. */
export function hoursForDay(
  hours: AvailabilityHours[] | undefined,
  day: Weekday,
): AvailabilityHours | undefined {
  return hours?.find((entry) => entry.day === day);
}

/** The AM/PM shifts a day's slots carry, in AM-then-PM order. */
export function shiftsForDay(
  slots: { day: Weekday; shift: Shift }[] | undefined,
  day: Weekday,
): Shift[] {
  const present = new Set(
    (slots ?? []).filter((slot) => slot.day === day).map((slot) => slot.shift),
  );
  return [Shift.am, Shift.pm].filter((shift) => present.has(shift));
}

/**
 * The per-day summary line, e.g. "Wed: AM, PM · 10:00 AM to 1:00 AM (closing)".
 * When no times were given for the day it reads "Wed: AM, PM · Times not given".
 * Returns null when the day has no shifts and no times.
 */
export function availabilityDaySummary(
  _day: Weekday,
  dayLabel: string,
  shifts: Shift[],
  hours: AvailabilityHours | undefined,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string | null {
  const shiftText = shifts
    .map((shift) =>
      shift === Shift.am ? t("roadie.shift.am") : t("roadie.shift.pm"),
    )
    .join(", ");
  const timesText = hours
    ? t("availability.summary.times", {
        earliest: formatAvailabilityTime(Number(hours.earliestStart)),
        latest: formatAvailabilityTime(Number(hours.latestEnd)),
      })
    : t("availability.summary.timesNotGiven");
  if (!shiftText && !hours) return null;
  const parts = [shiftText, timesText].filter(Boolean);
  return `${dayLabel}: ${parts.join(" · ")}`;
}

/**
 * The full availability summary across every day, joined by "; ". Returns the
 * "Times not given" fallback when no day carries shifts or times.
 */
export function availabilitySummary(
  slots: { day: Weekday; shift: Shift }[] | undefined,
  hours: AvailabilityHours[] | undefined,
  dayLabel: (day: Weekday) => string,
  t: (key: string, vars?: Record<string, string | number>) => string,
): string {
  const lines = AVAILABILITY_DAY_ORDER.map((day) =>
    availabilityDaySummary(
      day,
      dayLabel(day),
      shiftsForDay(slots, day),
      hoursForDay(hours, day),
      t,
    ),
  ).filter((line): line is string => line !== null);
  return lines.length > 0
    ? lines.join("; ")
    : t("availability.summary.timesNotGiven");
}
