import { type AvailabilityHours, Weekday } from "@/backend";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/useI18n";
import {
  AVAILABILITY_DAY_ORDER,
  AVAILABILITY_MAX_MINUTES,
  AVAILABILITY_MIN_MINUTES,
  buildAvailabilityTimeOptions,
  formatAvailabilityTime,
  hoursForDay,
  isLatestAfterEarliest,
} from "@/lib/availabilityHours";
import { cn } from "@/lib/utils";
import { Clock } from "lucide-react";
import { useMemo } from "react";

/** The 30-minute choice list, built once for every picker. */
const TIME_OPTIONS = buildAvailabilityTimeOptions();

/** The weekday copy key for a day, matching the shared weekday vocabulary. */
const DAY_LABEL_KEYS: Record<Weekday, string> = {
  [Weekday.mon]: "roadie.weekday.mon",
  [Weekday.tue]: "roadie.weekday.tue",
  [Weekday.wed]: "roadie.weekday.wed",
  [Weekday.thu]: "roadie.weekday.thu",
  [Weekday.fri]: "roadie.weekday.fri",
  [Weekday.sat]: "roadie.weekday.sat",
  [Weekday.sun]: "roadie.weekday.sun",
};

/** The default earliest start (10:00 AM) and latest finish (1:00 AM closing). */
const DEFAULT_EARLIEST = 10 * 60;
const DEFAULT_LATEST = AVAILABILITY_MAX_MINUTES;

/** One day's editable times, or null when the day has no times. */
type DayHours = { earliestStart: number; latestEnd: number } | null;

/** A native select styled to match the shared inputs. */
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
 * The shared per-day availability times editor. Each day offers an earliest
 * start picker, a latest finish picker and an Any time button that ticks AM and
 * PM and sets 6:00 AM to 1:00 AM. The editor is controlled: it reports the full
 * `AvailabilityHours[]` on every change, and the caller owns the AM/PM grid.
 */
export function AvailabilityHoursEditor({
  value,
  onChange,
  onAnyTime,
  disabled,
  ocidPrefix = "availability.editor",
}: {
  value: AvailabilityHours[];
  onChange: (hours: AvailabilityHours[]) => void;
  /** Called when Any time is pressed, so the caller can tick AM and PM. */
  onAnyTime?: (day: Weekday) => void;
  disabled?: boolean;
  ocidPrefix?: string;
}) {
  const { t } = useI18n();

  // Map the stored hours to a per-day draft keyed by weekday, so a day with no
  // entry reads as null and the pickers fall back to the defaults.
  const byDay = useMemo(() => {
    const map = new Map<Weekday, DayHours>();
    for (const day of AVAILABILITY_DAY_ORDER) {
      const entry = hoursForDay(value, day);
      map.set(
        day,
        entry
          ? {
              earliestStart: Number(entry.earliestStart),
              latestEnd: Number(entry.latestEnd),
            }
          : null,
      );
    }
    return map;
  }, [value]);

  const commit = (day: Weekday, next: DayHours) => {
    const others = value.filter((entry) => entry.day !== day);
    if (!next) {
      onChange(others);
      return;
    }
    onChange([
      ...others,
      {
        day,
        earliestStart: BigInt(next.earliestStart),
        latestEnd: BigInt(next.latestEnd),
      },
    ]);
  };

  const setEarliest = (day: Weekday, minutes: number) => {
    const current = byDay.get(day);
    const latestEnd = current?.latestEnd ?? DEFAULT_LATEST;
    commit(day, { earliestStart: minutes, latestEnd });
  };

  const setLatest = (day: Weekday, minutes: number) => {
    const current = byDay.get(day);
    const earliestStart = current?.earliestStart ?? DEFAULT_EARLIEST;
    commit(day, { earliestStart, latestEnd: minutes });
  };

  const handleAnyTime = (day: Weekday) => {
    commit(day, {
      earliestStart: AVAILABILITY_MIN_MINUTES,
      latestEnd: AVAILABILITY_MAX_MINUTES,
    });
    onAnyTime?.(day);
  };

  return (
    <div className="space-y-3" data-ocid={`${ocidPrefix}.panel`}>
      <div className="space-y-1">
        <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t("availability.editor.title")}
        </p>
        <p className="text-sm text-muted-foreground">
          {t("availability.editor.body")}
        </p>
      </div>

      <ul className="space-y-2">
        {AVAILABILITY_DAY_ORDER.map((day) => {
          const current = byDay.get(day) ?? null;
          const earliest = current?.earliestStart ?? DEFAULT_EARLIEST;
          const latest = current?.latestEnd ?? DEFAULT_LATEST;
          const invalid =
            current !== null && !isLatestAfterEarliest(earliest, latest);
          const dayLabel = t(DAY_LABEL_KEYS[day]);
          return (
            <li
              key={day}
              data-ocid={`${ocidPrefix}.day.${day}`}
              className="rounded-lg border border-border bg-card p-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-display text-sm font-semibold uppercase tracking-wide text-foreground">
                  {dayLabel}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-muted-foreground">
                    {current
                      ? `${formatAvailabilityTime(earliest)} – ${formatAvailabilityTime(latest)}`
                      : t("availability.editor.notGiven")}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    data-ocid={`${ocidPrefix}.any_time.${day}`}
                    onClick={() => handleAnyTime(day)}
                    className="touch-target rounded-full"
                  >
                    <Clock className="h-4 w-4" aria-hidden="true" />
                    {t("availability.editor.anyTime")}
                  </Button>
                </div>
              </div>

              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="space-y-1">
                  <span className="block text-xs font-medium text-muted-foreground">
                    {t("availability.editor.earliest")}
                  </span>
                  <TimeSelect
                    value={earliest}
                    onChange={(minutes) => setEarliest(day, minutes)}
                    label={`${dayLabel} ${t("availability.editor.earliest")}`}
                    ocid={`${ocidPrefix}.earliest.${day}`}
                    invalid={invalid}
                  />
                </div>
                <div className="space-y-1">
                  <span className="block text-xs font-medium text-muted-foreground">
                    {t("availability.editor.latest")}
                  </span>
                  <TimeSelect
                    value={latest}
                    onChange={(minutes) => setLatest(day, minutes)}
                    label={`${dayLabel} ${t("availability.editor.latest")}`}
                    ocid={`${ocidPrefix}.latest.${day}`}
                    invalid={invalid}
                  />
                </div>
              </div>

              {invalid && (
                <p
                  role="alert"
                  data-ocid={`${ocidPrefix}.invalid.${day}`}
                  className="mt-2 text-xs text-destructive"
                >
                  {t("availability.editor.invalid")}
                </p>
              )}

              {current && (
                <div className="mt-2 flex justify-end">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={disabled}
                    data-ocid={`${ocidPrefix}.clear.${day}`}
                    onClick={() => commit(day, null)}
                    className="touch-target rounded-full text-muted-foreground"
                  >
                    {t("availability.editor.clear")}
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
