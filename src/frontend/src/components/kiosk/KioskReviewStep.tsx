import { type AvailabilityHours, Shift, Weekday } from "@/backend";
import { WEEKDAY_ORDER } from "@/components/kiosk/KioskAvailabilityStep";
import type { KioskContact } from "@/components/kiosk/KioskContactStep";
import type { KioskDetails } from "@/components/kiosk/KioskDetailsStep";
import { hatSizeLabel, useKioskCopy } from "@/components/kiosk/copy";
import { formatAvailabilityTime, hoursForDay } from "@/lib/availabilityHours";
import { useEffect, useState } from "react";

/** Read a `File` into a data URL for previewing without a storage round trip. */
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the photo"));
    reader.readAsDataURL(file);
  });
}

/** Review step: a read-only summary of everything the roadie entered. */
export function KioskReviewStep({
  details,
  contact,
  availability,
  availabilityHours,
  photo,
  hasSignature,
  ppClassLabel,
}: {
  details: KioskDetails;
  contact: KioskContact;
  availability: Set<string>;
  availabilityHours: AvailabilityHours[];
  photo: File | null;
  hasSignature: boolean;
  ppClassLabel?: string;
}) {
  const t = useKioskCopy();

  // The saved photo (camera or upload) previews here exactly as it does on the
  // photo step, so the roadie sees the same image the sign-up will submit.
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!photo) {
      setPhotoUrl(null);
      return;
    }
    let active = true;
    void fileToDataUrl(photo).then((url) => {
      if (active) setPhotoUrl(url);
    });
    return () => {
      active = false;
    };
  }, [photo]);

  const fullName = [details.firstName.trim(), details.lastName.trim()]
    .filter(Boolean)
    .join(" ");

  const rows: Array<{ label: string; value: string }> = [
    { label: t("field.name"), value: fullName },
    {
      label: t("field.preferredName"),
      value: details.preferredName || t("common.none"),
    },
    {
      label: t("field.position"),
      value: details.positionAppliedFor,
    },
    ...(ppClassLabel
      ? [{ label: t("field.ppClass"), value: ppClassLabel }]
      : []),
    {
      label: t("field.hometown"),
      value: details.hometown || t("common.none"),
    },
    {
      label: t("field.shirtSize"),
      value: details.shirtSize || t("common.none"),
    },
    {
      label: t("field.hatSize"),
      value: details.hatSize
        ? hatSizeLabel(details.hatSize, t)
        : t("common.none"),
    },
    {
      label: t("field.shiftsWanted"),
      value: details.shiftsWantedPerWeek || t("common.none"),
    },
    {
      label: t("field.weekdayLunch"),
      value:
        details.weekdayLunch === "yes"
          ? t("common.yes")
          : details.weekdayLunch === "no"
            ? t("common.no")
            : t("common.none"),
    },
    { label: t("field.email"), value: contact.email },
    {
      label: t("field.is18OrOlder"),
      value: contact.is18OrOlder === "yes" ? t("common.yes") : t("common.no"),
    },
    {
      label: t("field.is21OrOlder"),
      value: contact.is21OrOlder === "yes" ? t("common.yes") : t("common.no"),
    },
    {
      label: t("field.hobbies"),
      value: details.hobbies || t("common.none"),
    },
    {
      label: t("field.favoriteSnack"),
      value: details.favoriteSnack || t("common.none"),
    },
    {
      label: t("field.favoriteTeam"),
      value: details.favoriteTeam || t("common.none"),
    },
    {
      label: t("field.favoriteDrink"),
      value: details.favoriteDrink || t("common.none"),
    },
    {
      label: t("field.favoriteColor"),
      value: details.favoriteColor || t("common.none"),
    },
    {
      label: t("field.funFact"),
      value: details.funFact || t("common.none"),
    },
    {
      label: t("field.goalHere"),
      value: details.goalHere || t("common.none"),
    },
  ];

  const availabilityLines = WEEKDAY_ORDER.flatMap((day) => {
    const shifts = ([Shift.am, Shift.pm] as Shift[]).filter((shift) =>
      availability.has(`${day}-${shift}`),
    );
    const hours = hoursForDay(availabilityHours, day);
    if (shifts.length === 0 && !hours) return [];
    const shiftText = shifts
      .map((shift) =>
        shift === Shift.am ? t("availability.am") : t("availability.pm"),
      )
      .join(", ");
    const timesText = hours
      ? t("availability.summary.times", {
          earliest: formatAvailabilityTime(Number(hours.earliestStart)),
          latest: formatAvailabilityTime(Number(hours.latestEnd)),
        })
      : t("availability.summary.timesNotGiven");
    const parts = [shiftText, timesText].filter(Boolean);
    return [`${t(`kiosk.weekday.${day}`)}: ${parts.join(" · ")}`];
  });

  return (
    <div className="space-y-6" data-ocid="kiosk.review_step">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          {t("review.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("review.body")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("review.photo")}
          </p>
          {photoUrl ? (
            <div className="mt-2 flex items-center gap-3">
              <img
                src={photoUrl}
                alt={t("photo.previewAlt")}
                className="h-16 w-16 shrink-0 rounded-md border border-border object-cover"
              />
              <p className="text-sm text-foreground">
                {t("review.photoReady")}
              </p>
            </div>
          ) : (
            <p className="mt-1 text-sm text-foreground">{t("common.none")}</p>
          )}
        </div>
        <div className="rounded-lg border border-border bg-card p-4">
          <p className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {t("review.signature")}
          </p>
          <p className="mt-1 text-sm text-foreground">
            {hasSignature ? t("review.signatureReady") : t("common.none")}
          </p>
        </div>
      </div>

      <dl className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-card">
        {rows.map((row) => (
          <div
            key={row.label}
            className="flex flex-col gap-0.5 px-4 py-3 sm:flex-row sm:items-baseline sm:justify-between sm:gap-6"
          >
            <dt className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              {row.label}
            </dt>
            <dd className="break-words text-sm text-foreground sm:text-right">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="rounded-lg border border-border bg-card p-4">
        <p className="font-display text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          {t("availability.title")}
        </p>
        {availabilityLines.length > 0 ? (
          <ul className="mt-2 space-y-1 text-sm text-foreground">
            {availabilityLines.map((line) => (
              <li key={line} className="break-words">
                {line}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-foreground">
            {t("availability.noneSelected")}
          </p>
        )}
      </div>
    </div>
  );
}
