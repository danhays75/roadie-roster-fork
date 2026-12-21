import {
  type AvailabilityHours,
  type AvailabilitySlot,
  type ContactSet,
  type RoadieProfile,
  Shift,
  type Weekday,
} from "@/backend";
import { AvailabilityHoursEditor } from "@/components/roadie/AvailabilityHoursEditor";
import {
  HAT_SIZES,
  SHIRT_SIZES,
  WEEKDAYS,
} from "@/components/roadie/constants";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/hooks/useI18n";
import { cn } from "@/lib/utils";
import { useMemo, useState } from "react";

/** The editable draft of a sign-up's answers, held as plain strings. */
interface AnswersDraft {
  name: string;
  preferredName: string;
  hometown: string;
  hobbies: string;
  favoriteMovie: string;
  favoriteSnack: string;
  favoriteTeam: string;
  favoriteDrink: string;
  favoriteColor: string;
  funFact: string;
  goalHere: string;
  positionAppliedFor: string;
  shirtSize: string;
  hatSize: string;
  shiftsWantedPerWeek: string;
  weekdayLunch: string;
  email: string;
  is18OrOlder: string;
  is21OrOlder: string;
}

/** A stable key for one AM/PM availability slot. */
function slotKey(day: Weekday, shift: Shift): string {
  return `${day}-${shift}`;
}

/** Build the editable draft from the stored profile and contact set. */
function toDraft(profile: RoadieProfile, contactSet: ContactSet): AnswersDraft {
  return {
    name: profile.name ?? "",
    preferredName: profile.preferredName ?? "",
    hometown: profile.hometown ?? "",
    hobbies: profile.hobbies ?? "",
    favoriteMovie: profile.favoriteMovie ?? "",
    favoriteSnack: profile.favoriteSnack ?? "",
    favoriteTeam: profile.favoriteTeam ?? "",
    favoriteDrink: profile.favoriteDrink ?? "",
    favoriteColor: profile.favoriteColor ?? "",
    funFact: profile.funFact ?? "",
    goalHere: profile.goalHere ?? "",
    positionAppliedFor: profile.positionAppliedFor ?? "",
    shirtSize: profile.shirtSize ?? "",
    hatSize: profile.hatSize ?? "",
    shiftsWantedPerWeek:
      profile.shiftsWantedPerWeek === undefined
        ? ""
        : profile.shiftsWantedPerWeek.toString(),
    weekdayLunch:
      profile.weekdayLunch === undefined
        ? ""
        : profile.weekdayLunch
          ? "yes"
          : "no",
    email: contactSet.email ?? "",
    is18OrOlder: contactSet.is18OrOlder ? "yes" : "no",
    is21OrOlder: contactSet.is21OrOlder ? "yes" : "no",
  };
}

/** A labelled text field matching the shared form vocabulary. */
function Field({
  id,
  label,
  hint,
  children,
  className,
}: {
  id: string;
  label: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <Label htmlFor={id} className="font-display uppercase tracking-wide">
        {label}
      </Label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  );
}

/** A native select styled to match the shared inputs. */
function NativeSelect({
  id,
  value,
  onChange,
  children,
  ariaLabel,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  children: React.ReactNode;
  ariaLabel?: string;
}) {
  return (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="touch-target h-11 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground shadow-xs outline-none transition-[color,box-shadow] focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]"
    >
      {children}
    </select>
  );
}

/**
 * The shared full sign-up answers form. It edits the profile, contact set and
 * per-day availability (the AM/PM grid plus the optional earliest/latest times)
 * and reports the assembled `RoadieProfile` and `ContactSet` on save. The caller
 * owns the save mutation, so the same form serves a pending sign-up and an
 * approved roadie. The photo and signatures are never touched here.
 */
export function SignupAnswersForm({
  profile,
  contactSet,
  saving,
  error,
  onSave,
  onCancel,
  ocidPrefix = "roadie.answers",
}: {
  profile: RoadieProfile;
  contactSet: ContactSet;
  saving?: boolean;
  error?: string | null;
  onSave: (profile: RoadieProfile, contactSet: ContactSet) => void;
  onCancel: () => void;
  ocidPrefix?: string;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState<AnswersDraft>(() =>
    toDraft(profile, contactSet),
  );
  const [slots, setSlots] = useState<Set<string>>(
    () =>
      new Set(
        (contactSet.availability ?? []).map((slot) =>
          slotKey(slot.day, slot.shift),
        ),
      ),
  );
  const [hours, setHours] = useState<AvailabilityHours[]>(
    () => contactSet.availabilityHours ?? [],
  );
  const [underageConfirm, setUnderageConfirm] = useState(false);

  const set = <K extends keyof AnswersDraft>(key: K, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  const toggleSlot = (day: Weekday, shift: Shift) => {
    setSlots((current) => {
      const next = new Set(current);
      const key = slotKey(day, shift);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const anyTimeForDay = (day: Weekday) => {
    setSlots((current) => {
      const next = new Set(current);
      next.add(slotKey(day, Shift.am));
      next.add(slotKey(day, Shift.pm));
      return next;
    });
  };

  // The availability changed when the AM/PM grid or the per-day times differ
  // from what was stored, which sets the re-sign flag on the backend.
  const availabilityChanged = useMemo(() => {
    const originalSlots = new Set(
      (contactSet.availability ?? []).map((slot) =>
        slotKey(slot.day, slot.shift),
      ),
    );
    if (originalSlots.size !== slots.size) return true;
    for (const key of slots) if (!originalSlots.has(key)) return true;
    const originalHours = contactSet.availabilityHours ?? [];
    if (originalHours.length !== hours.length) return true;
    return hours.some((entry) => {
      const match = originalHours.find((item) => item.day === entry.day);
      return (
        !match ||
        match.earliestStart !== entry.earliestStart ||
        match.latestEnd !== entry.latestEnd
      );
    });
  }, [contactSet.availability, contactSet.availabilityHours, slots, hours]);

  const isUnderage = draft.is18OrOlder === "no";

  const submit = () => {
    if (isUnderage && !underageConfirm) {
      setUnderageConfirm(true);
      return;
    }
    const shifts = Number.parseInt(draft.shiftsWantedPerWeek, 10);
    const nextProfile: RoadieProfile = {
      name: draft.name.trim(),
      preferredName: draft.preferredName.trim() || undefined,
      hometown: draft.hometown.trim() || undefined,
      hobbies: draft.hobbies.trim() || undefined,
      favoriteMovie: draft.favoriteMovie.trim() || undefined,
      favoriteSnack: draft.favoriteSnack.trim() || undefined,
      favoriteTeam: draft.favoriteTeam.trim() || undefined,
      favoriteDrink: draft.favoriteDrink.trim() || undefined,
      favoriteColor: draft.favoriteColor.trim() || undefined,
      funFact: draft.funFact.trim() || undefined,
      goalHere: draft.goalHere.trim() || undefined,
      positionAppliedFor: draft.positionAppliedFor.trim() || undefined,
      shirtSize: draft.shirtSize || undefined,
      hatSize: draft.hatSize || undefined,
      shiftsWantedPerWeek: Number.isNaN(shifts) ? undefined : BigInt(shifts),
      weekdayLunch:
        draft.weekdayLunch === "" ? undefined : draft.weekdayLunch === "yes",
    };
    const availability: AvailabilitySlot[] = [];
    for (const key of slots) {
      const [day, shift] = key.split("-") as [Weekday, Shift];
      availability.push({ day, shift });
    }
    const nextContact: ContactSet = {
      ...contactSet,
      email: draft.email.trim(),
      is18OrOlder: draft.is18OrOlder === "yes",
      is21OrOlder: draft.is21OrOlder === "yes",
      availability,
      availabilityHours: hours,
      availabilityResignPending:
        contactSet.availabilityResignPending || availabilityChanged,
    };
    onSave(nextProfile, nextContact);
  };

  return (
    <div className="space-y-6" data-ocid={`${ocidPrefix}.form`}>
      <div className="space-y-1">
        <h3 className="font-display text-lg font-semibold uppercase tracking-wide">
          {t("roadie.answers.title")}
        </h3>
        <p className="text-sm text-muted-foreground">
          {t("roadie.answers.body")}
        </p>
      </div>

      <section className="space-y-4" data-ocid={`${ocidPrefix}.profile`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${ocidPrefix}-name`} label={t("profile.fullName")}>
            <Input
              id={`${ocidPrefix}-name`}
              data-ocid={`${ocidPrefix}.name.input`}
              value={draft.name}
              onChange={(event) => set("name", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-preferred`}
            label={t("roadie.field.preferredName")}
          >
            <Input
              id={`${ocidPrefix}-preferred`}
              data-ocid={`${ocidPrefix}.preferred.input`}
              value={draft.preferredName}
              onChange={(event) => set("preferredName", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-hometown`}
            label={t("roadie.field.hometown")}
          >
            <Input
              id={`${ocidPrefix}-hometown`}
              data-ocid={`${ocidPrefix}.hometown.input`}
              value={draft.hometown}
              onChange={(event) => set("hometown", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-position`}
            label={t("roadie.field.positionAppliedFor")}
          >
            <Input
              id={`${ocidPrefix}-position`}
              data-ocid={`${ocidPrefix}.position.input`}
              value={draft.positionAppliedFor}
              onChange={(event) =>
                set("positionAppliedFor", event.target.value)
              }
              className="touch-target"
            />
          </Field>
          <Field id={`${ocidPrefix}-shirt`} label={t("roadie.field.shirtSize")}>
            <NativeSelect
              id={`${ocidPrefix}-shirt`}
              value={draft.shirtSize}
              onChange={(value) => set("shirtSize", value)}
              ariaLabel={t("roadie.field.shirtSize")}
            >
              <option value="">{t("roadie.field.none")}</option>
              {SHIRT_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field id={`${ocidPrefix}-hat`} label={t("roadie.field.hatSize")}>
            <NativeSelect
              id={`${ocidPrefix}-hat`}
              value={draft.hatSize}
              onChange={(value) => set("hatSize", value)}
              ariaLabel={t("roadie.field.hatSize")}
            >
              <option value="">{t("roadie.field.none")}</option>
              {HAT_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field
            id={`${ocidPrefix}-shifts`}
            label={t("roadie.answers.field.shiftsWanted")}
          >
            <Input
              id={`${ocidPrefix}-shifts`}
              data-ocid={`${ocidPrefix}.shifts.input`}
              type="number"
              inputMode="numeric"
              min={0}
              max={7}
              value={draft.shiftsWantedPerWeek}
              onChange={(event) =>
                set("shiftsWantedPerWeek", event.target.value)
              }
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-lunch`}
            label={t("roadie.answers.field.weekdayLunch")}
          >
            <NativeSelect
              id={`${ocidPrefix}-lunch`}
              value={draft.weekdayLunch}
              onChange={(value) => set("weekdayLunch", value)}
              ariaLabel={t("roadie.answers.field.weekdayLunch")}
            >
              <option value="">{t("roadie.field.none")}</option>
              <option value="yes">{t("roadie.answers.field.yes")}</option>
              <option value="no">{t("roadie.answers.field.no")}</option>
            </NativeSelect>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${ocidPrefix}-hobbies`} label={t("roadie.field.hobbies")}>
            <Textarea
              id={`${ocidPrefix}-hobbies`}
              data-ocid={`${ocidPrefix}.hobbies.input`}
              value={draft.hobbies}
              maxLength={200}
              onChange={(event) => set("hobbies", event.target.value)}
            />
          </Field>
          <Field
            id={`${ocidPrefix}-snack`}
            label={t("roadie.field.favoriteSnack")}
          >
            <Input
              id={`${ocidPrefix}-snack`}
              data-ocid={`${ocidPrefix}.snack.input`}
              value={draft.favoriteSnack}
              maxLength={200}
              onChange={(event) => set("favoriteSnack", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-team`}
            label={t("roadie.field.favoriteTeam")}
          >
            <Input
              id={`${ocidPrefix}-team`}
              data-ocid={`${ocidPrefix}.team.input`}
              value={draft.favoriteTeam}
              maxLength={200}
              onChange={(event) => set("favoriteTeam", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-drink`}
            label={t("roadie.field.favoriteDrink")}
          >
            <Input
              id={`${ocidPrefix}-drink`}
              data-ocid={`${ocidPrefix}.drink.input`}
              value={draft.favoriteDrink}
              maxLength={200}
              onChange={(event) => set("favoriteDrink", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-color`}
            label={t("roadie.field.favoriteColor")}
          >
            <Input
              id={`${ocidPrefix}-color`}
              data-ocid={`${ocidPrefix}.color.input`}
              value={draft.favoriteColor}
              maxLength={200}
              onChange={(event) => set("favoriteColor", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-movie`}
            label={t("roadie.field.favoriteMovie")}
          >
            <Input
              id={`${ocidPrefix}-movie`}
              data-ocid={`${ocidPrefix}.movie.input`}
              value={draft.favoriteMovie}
              maxLength={200}
              onChange={(event) => set("favoriteMovie", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field id={`${ocidPrefix}-fun`} label={t("roadie.field.funFact")}>
            <Textarea
              id={`${ocidPrefix}-fun`}
              data-ocid={`${ocidPrefix}.fun.input`}
              value={draft.funFact}
              maxLength={200}
              onChange={(event) => set("funFact", event.target.value)}
            />
          </Field>
          <Field id={`${ocidPrefix}-goal`} label={t("roadie.field.goalHere")}>
            <Textarea
              id={`${ocidPrefix}-goal`}
              data-ocid={`${ocidPrefix}.goal.input`}
              value={draft.goalHere}
              maxLength={200}
              onChange={(event) => set("goalHere", event.target.value)}
            />
          </Field>
        </div>
      </section>

      <section className="space-y-4" data-ocid={`${ocidPrefix}.contact`}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id={`${ocidPrefix}-email`} label={t("roadie.field.email")}>
            <Input
              id={`${ocidPrefix}-email`}
              data-ocid={`${ocidPrefix}.email.input`}
              type="email"
              inputMode="email"
              value={draft.email}
              onChange={(event) => set("email", event.target.value)}
              className="touch-target"
            />
          </Field>
          <Field
            id={`${ocidPrefix}-is18`}
            label={t("roadie.answers.field.is18OrOlder")}
          >
            <NativeSelect
              id={`${ocidPrefix}-is18`}
              value={draft.is18OrOlder}
              onChange={(value) => {
                setUnderageConfirm(false);
                set("is18OrOlder", value);
              }}
              ariaLabel={t("roadie.answers.field.is18OrOlder")}
            >
              <option value="yes">{t("roadie.answers.field.yes")}</option>
              <option value="no">{t("roadie.answers.field.no")}</option>
            </NativeSelect>
          </Field>
          {draft.is18OrOlder === "yes" && (
            <Field
              id={`${ocidPrefix}-is21`}
              label={t("roadie.answers.field.is21OrOlder")}
            >
              <NativeSelect
                id={`${ocidPrefix}-is21`}
                value={draft.is21OrOlder}
                onChange={(value) => set("is21OrOlder", value)}
                ariaLabel={t("roadie.answers.field.is21OrOlder")}
              >
                <option value="yes">{t("roadie.answers.field.yes")}</option>
                <option value="no">{t("roadie.answers.field.no")}</option>
              </NativeSelect>
            </Field>
          )}
        </div>
      </section>

      <section className="space-y-3" data-ocid={`${ocidPrefix}.availability`}>
        <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t("roadie.field.availability")}
        </p>
        <ul className="space-y-2">
          {WEEKDAYS.map(({ value: day, labelKey }) => (
            <li
              key={day}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-3"
            >
              <span className="font-display text-sm font-semibold uppercase tracking-wide">
                {t(labelKey)}
              </span>
              <div className="flex items-center gap-2">
                {[Shift.am, Shift.pm].map((shift) => {
                  const active = slots.has(slotKey(day, shift));
                  return (
                    <Button
                      key={shift}
                      type="button"
                      variant={active ? "default" : "outline"}
                      size="sm"
                      aria-pressed={active}
                      data-ocid={`${ocidPrefix}.slot.${day}.${shift}`}
                      onClick={() => toggleSlot(day, shift)}
                      className="touch-target min-w-[44px] rounded-full"
                    >
                      {shift === Shift.am
                        ? t("roadie.shift.am")
                        : t("roadie.shift.pm")}
                    </Button>
                  );
                })}
              </div>
            </li>
          ))}
        </ul>
        <AvailabilityHoursEditor
          value={hours}
          onChange={setHours}
          onAnyTime={anyTimeForDay}
          ocidPrefix={`${ocidPrefix}.hours`}
        />
      </section>

      {availabilityChanged && (
        <p
          data-ocid={`${ocidPrefix}.resign_note`}
          className="rounded-md border border-border bg-muted/40 p-3 text-sm text-muted-foreground"
        >
          {t("roadie.answers.availabilityChanged")}
        </p>
      )}

      {isUnderage && (
        <p
          role="alert"
          data-ocid={`${ocidPrefix}.underage`}
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {t("roadie.answers.underage")}
        </p>
      )}

      {error && (
        <p
          role="alert"
          data-ocid={`${ocidPrefix}.error_state`}
          className="text-sm text-destructive"
        >
          {error}
        </p>
      )}

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          type="button"
          variant="outline"
          className="touch-target"
          data-ocid={`${ocidPrefix}.cancel_button`}
          disabled={saving}
          onClick={onCancel}
        >
          {t("photo.crop.cancel")}
        </Button>
        <Button
          type="button"
          className="touch-target"
          data-ocid={`${ocidPrefix}.save_button`}
          disabled={saving}
          onClick={submit}
        >
          {t("roadie.answers.save")}
        </Button>
      </div>
    </div>
  );
}
