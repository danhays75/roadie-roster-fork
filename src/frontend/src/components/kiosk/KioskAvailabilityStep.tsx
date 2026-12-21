import { type AvailabilityHours, Shift, Weekday } from "@/backend";
import { useKioskCopy } from "@/components/kiosk/copy";
import {
  AVAILABILITY_MAX_MINUTES,
  AVAILABILITY_MIN_MINUTES,
  buildAvailabilityTimeOptions,
  formatAvailabilityTime,
  hoursForDay,
  isLatestAfterEarliest,
} from "@/lib/availabilityHours";
import { cn } from "@/lib/utils";
import { Check, Clock } from "lucide-react";

/** The kiosk availability grid order: Wednesday through Tuesday. */
export const WEEKDAY_ORDER: Weekday[] = [
  Weekday.wed,
  Weekday.thu,
  Weekday.fri,
  Weekday.sat,
  Weekday.sun,
  Weekday.mon,
  Weekday.tue,
];

const SHIFTS: Shift[] = [Shift.am, Shift.pm];

/** The 30-minute choice list, built once for every picker. */
const TIME_OPTIONS = buildAvailabilityTimeOptions();

/** The default earliest start (10:00 AM) and latest finish (1:00 AM closing). */
const DEFAULT_EARLIEST = 10 * 60;
const DEFAULT_LATEST = AVAILABILITY_MAX_MINUTES;

/** A stable key for one availability cell. */
export function slotKey(day: Weekday, shift: Shift): string {
  return `${day}-${shift}`;
}

/** A native select styled to match the kiosk inputs. */
function TimeSelect({
  value,
  onChange,
  label,
  ocid,
  invalid,
}: {
  value: number;
  onChange: (minutes: number) => void;
  label: string;
  ocid: string;
  invalid?: boolean;
}) {
  return (
    <select
      aria-label={label}
      aria-invalid={invalid || undefined}
      data-ocid={ocid}
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      className={cn(
        "touch-target h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]",
        invalid && "border-destructive ring-destructive/20",
      )}
    >
      {TIME_OPTIONS.map((option) => (
        <option key={option.minutes} value={option.minutes}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

/**
 * Availability step: a Wed–Tue × AM/PM toggle grid, plus an optional earliest
 * start and latest finish picker for each day the roadie taps. Times stay
 * optional; Any time ticks AM and PM and sets 6:00 AM to 1:00 AM.
 */
export function KioskAvailabilityStep({
  selected,
  onToggle,
  hours,
  onHoursChange,
  error,
}: {
  selected: Set<string>;
  onToggle: (day: Weekday, shift: Shift) => void;
  hours: AvailabilityHours[];
  onHoursChange: (hours: AvailabilityHours[]) => void;
  error?: string;
}) {
  const t = useKioskCopy();

  const commit = (
    day: Weekday,
    next: { earliestStart: number; latestEnd: number } | null,
  ) => {
    const others = hours.filter((entry) => entry.day !== day);
    if (!next) {
      onHoursChange(others);
      return;
    }
    onHoursChange([
      ...others,
      {
        day,
        earliestStart: BigInt(next.earliestStart),
        latestEnd: BigInt(next.latestEnd),
      },
    ]);
  };

  const setEarliest = (day: Weekday, minutes: number) => {
    const current = hoursForDay(hours, day);
    const latestEnd = current ? Number(current.latestEnd) : DEFAULT_LATEST;
    commit(day, { earliestStart: minutes, latestEnd });
  };

  const setLatest = (day: Weekday, minutes: number) => {
    const current = hoursForDay(hours, day);
    const earliestStart = current
      ? Number(current.earliestStart)
      : DEFAULT_EARLIEST;
    commit(day, { earliestStart, latestEnd: minutes });
  };

  const handleAnyTime = (day: Weekday) => {
    commit(day, {
      earliestStart: AVAILABILITY_MIN_MINUTES,
      latestEnd: AVAILABILITY_MAX_MINUTES,
    });
    if (!selected.has(slotKey(day, Shift.am))) onToggle(day, Shift.am);
    if (!selected.has(slotKey(day, Shift.pm))) onToggle(day, Shift.pm);
  };

  return (
    <div className="space-y-6" data-ocid="kiosk.availability_step">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          {t("availability.title")}
        </h2>
        <p className="text-sm text-muted-foreground">
          {t("availability.body")}
        </p>
      </div>

      <div className="overflow-hidden rounded-lg border border-border bg-card">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{t("availability.title")}</caption>
          <thead>
            <tr className="bg-secondary text-secondary-foreground">
              <th
                scope="col"
                className="px-3 py-3 text-left font-display text-xs font-semibold uppercase tracking-wider"
              >
                {t("availability.day")}
              </th>
              {SHIFTS.map((shift) => (
                <th
                  key={shift}
                  scope="col"
                  className="px-3 py-3 text-center font-display text-xs font-semibold uppercase tracking-wider"
                >
                  {shift === Shift.am
                    ? t("availability.am")
                    : t("availability.pm")}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {WEEKDAY_ORDER.map((day, index) => {
              const dayLabel = t(`kiosk.weekday.${day}`);
              return (
                <tr
                  key={day}
                  className={cn(
                    "border-t border-border align-top",
                    index % 2 === 1 && "bg-muted/30",
                  )}
                >
                  <th
                    scope="row"
                    className="px-3 py-3 text-left font-display text-sm font-medium uppercase tracking-wide text-foreground"
                  >
                    {dayLabel}
                  </th>
                  {SHIFTS.map((shift) => {
                    const key = slotKey(day, shift);
                    const active = selected.has(key);
                    return (
                      <td key={shift} className="px-2 py-3 text-center">
                        <button
                          type="button"
                          data-ocid={`kiosk.availability.${day}.${shift}`}
                          aria-pressed={active}
                          aria-label={`${dayLabel} ${
                            shift === Shift.am
                              ? t("availability.am")
                              : t("availability.pm")
                          }`}
                          onClick={() => onToggle(day, shift)}
                          className={cn(
                            "touch-target mx-auto flex h-11 w-full max-w-24 items-center justify-center gap-1.5 rounded-md border font-display text-xs font-semibold uppercase tracking-wider transition-colors",
                            active
                              ? "border-accent bg-accent text-accent-foreground"
                              : "border-input bg-card text-muted-foreground hover:bg-muted hover:text-foreground",
                          )}
                        >
                          {active && (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          )}
                          {active
                            ? t("availability.available")
                            : t("availability.unavailable")}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-3">
        <div className="space-y-1">
          <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
            {t("availability.times.title")}
          </p>
          <p className="text-sm text-muted-foreground">
            {t("availability.times.body")}
          </p>
        </div>

        <ul className="space-y-2">
          {WEEKDAY_ORDER.map((day) => {
            const dayLabel = t(`kiosk.weekday.${day}`);
            const current = hoursForDay(hours, day);
            const earliest = current
              ? Number(current.earliestStart)
              : DEFAULT_EARLIEST;
            const latest = current ? Number(current.latestEnd) : DEFAULT_LATEST;
            const invalid =
              current !== undefined && !isLatestAfterEarliest(earliest, latest);
            const daySelected =
              selected.has(slotKey(day, Shift.am)) ||
              selected.has(slotKey(day, Shift.pm));
            return (
              <li
                key={day}
                data-ocid={`kiosk.availability.times.${day}`}
                className={cn(
                  "rounded-lg border p-3 transition-colors",
                  daySelected
                    ? "border-border bg-card"
                    : "border-dashed border-border bg-muted/20",
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-display text-sm font-semibold uppercase tracking-wide text-foreground">
                    {dayLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {current
                        ? `${formatAvailabilityTime(earliest)} – ${formatAvailabilityTime(latest)}`
                        : t("availability.times.notGiven")}
                    </span>
                    <button
                      type="button"
                      data-ocid={`kiosk.availability.any_time.${day}`}
                      onClick={() => handleAnyTime(day)}
                      className="touch-target inline-flex h-11 items-center gap-1.5 rounded-full border border-input bg-card px-4 font-display text-xs font-semibold uppercase tracking-wider text-foreground transition-colors hover:bg-muted"
                    >
                      <Clock className="h-4 w-4" aria-hidden="true" />
                      {t("availability.times.anyTime")}
                    </button>
                  </div>
                </div>

                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-muted-foreground">
                      {t("availability.times.earliest")}
                    </span>
                    <TimeSelect
                      value={earliest}
                      onChange={(minutes) => setEarliest(day, minutes)}
                      label={`${dayLabel} ${t("availability.times.earliest")}`}
                      ocid={`kiosk.availability.earliest.${day}`}
                      invalid={invalid}
                    />
                  </div>
                  <div className="space-y-1">
                    <span className="block text-xs font-medium text-muted-foreground">
                      {t("availability.times.latest")}
                    </span>
                    <TimeSelect
                      value={latest}
                      onChange={(minutes) => setLatest(day, minutes)}
                      label={`${dayLabel} ${t("availability.times.latest")}`}
                      ocid={`kiosk.availability.latest.${day}`}
                      invalid={invalid}
                    />
                  </div>
                </div>

                {invalid && (
                  <p
                    role="alert"
                    data-ocid={`kiosk.availability.invalid.${day}`}
                    className="mt-2 text-xs text-destructive"
                  >
                    {t("availability.times.invalid")}
                  </p>
                )}

                {current && (
                  <div className="mt-2 flex justify-end">
                    <button
                      type="button"
                      data-ocid={`kiosk.availability.clear.${day}`}
                      onClick={() => commit(day, null)}
                      className="touch-target inline-flex h-11 items-center rounded-full px-4 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      {t("availability.times.clear")}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>

      <p className="text-sm text-muted-foreground">
        {t("availability.selected", { count: selected.size })}
      </p>

      {error && (
        <p
          role="alert"
          data-ocid="kiosk.availability.error_state"
          className="text-sm font-medium text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}
