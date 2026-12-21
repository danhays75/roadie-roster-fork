import {
  type AvailabilityHours,
  type AvailabilitySlot,
  type ContactSet,
  type Roadie,
  type RoadieProfile,
  Shift,
  type Weekday,
} from "@/backend";
import { AvailabilityHoursEditor } from "@/components/roadie/AvailabilityHoursEditor";
import { PhotoCropDialog } from "@/components/roadie/PhotoCropDialog";
import {
  HAT_SIZES,
  SHIRT_SIZES,
  WEEKDAYS,
} from "@/components/roadie/constants";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useI18n } from "@/hooks/useI18n";
import {
  useEditRoadieAnswers,
  usePositions,
  useSetRoadiePhoto,
} from "@/hooks/useQueries";
import { cn } from "@/lib/utils";
import { Camera, Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

/** The editable text fields of the profile, keyed for the draft. */
type ProfileTextKey =
  | "firstName"
  | "lastName"
  | "preferredName"
  | "hometown"
  | "positionAppliedFor"
  | "hobbies"
  | "favoriteSnack"
  | "favoriteTeam"
  | "favoriteDrink"
  | "favoriteColor"
  | "funFact"
  | "goalHere";

/** The editable contact text fields. */
type ContactTextKey = "email";

/**
 * Turn stored photo bytes into a `File` so the crop dialog can open on the
 * roadie's original photo instead of the already-cropped one. Returns null when
 * there are no bytes.
 */
function refToFile(ref: Uint8Array | undefined): File | null {
  if (!ref || ref.length === 0) return null;
  const buffer = ref.buffer.slice(
    ref.byteOffset,
    ref.byteOffset + ref.byteLength,
  ) as ArrayBuffer;
  return new File([buffer], "photo-original.jpg", { type: "image/jpeg" });
}

/** Split a stored full name into first and last name for the two boxes. */
function splitName(name: string): { firstName: string; lastName: string } {
  const trimmed = name.trim();
  const space = trimmed.indexOf(" ");
  if (space === -1) return { firstName: trimmed, lastName: "" };
  return {
    firstName: trimmed.slice(0, space),
    lastName: trimmed.slice(space + 1).trim(),
  };
}

/** A labelled text input row. */
function TextField({
  id,
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  ocid,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
  ocid: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        placeholder={placeholder}
        data-ocid={ocid}
        className="touch-target"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** A labelled multi-line text input row. */
function TextAreaField({
  id,
  label,
  value,
  onChange,
  ocid,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  ocid: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Textarea
        id={id}
        value={value}
        rows={2}
        data-ocid={ocid}
        className="min-h-11"
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}

/** A section heading inside the form. */
function FormSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset className="space-y-3 rounded-lg border border-border bg-background p-4">
      <legend className="px-1 font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {title}
      </legend>
      {children}
    </fieldset>
  );
}

/**
 * The Managing-Partner-only sign-up answers editor. It opens pre-filled with the
 * roadie's current answers, lets the manager change any field, and on save sends
 * only the fields that actually changed so the backend merge keeps everything
 * else (photo and signatures) untouched. A new date of birth that is below the
 * minimum age of the roadie's position shows a warning and holds the save until
 * the manager acknowledges it. Availability uses the shared per-day times editor
 * beside the unchanged AM/PM grid.
 */
export function EditRoadieAnswersDialog({
  roadie,
  contactSet,
  open,
  onOpenChange,
}: {
  roadie: Roadie;
  contactSet: ContactSet;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useI18n();
  const edit = useEditRoadieAnswers();
  const setPhoto = useSetRoadiePhoto();
  const { data: positions } = usePositions();

  const initialName = splitName(roadie.profile.name);

  const [profile, setProfile] = useState<Record<ProfileTextKey, string>>({
    firstName: initialName.firstName,
    lastName: initialName.lastName,
    preferredName: roadie.profile.preferredName ?? "",
    hometown: roadie.profile.hometown ?? "",
    positionAppliedFor: roadie.profile.positionAppliedFor ?? "",
    hobbies: roadie.profile.hobbies ?? "",
    favoriteSnack: roadie.profile.favoriteSnack ?? "",
    favoriteTeam: roadie.profile.favoriteTeam ?? "",
    favoriteDrink: roadie.profile.favoriteDrink ?? "",
    favoriteColor: roadie.profile.favoriteColor ?? "",
    funFact: roadie.profile.funFact ?? "",
    goalHere: roadie.profile.goalHere ?? "",
  });
  const [shirtSize, setShirtSize] = useState(roadie.profile.shirtSize ?? "");
  const [hatSize, setHatSize] = useState(roadie.profile.hatSize ?? "");
  const [shiftsWanted, setShiftsWanted] = useState(
    roadie.profile.shiftsWantedPerWeek?.toString() ?? "",
  );
  const [weekdayLunch, setWeekdayLunch] = useState<"yes" | "no" | "unset">(
    roadie.profile.weekdayLunch === undefined
      ? "unset"
      : roadie.profile.weekdayLunch
        ? "yes"
        : "no",
  );

  const [contact, setContact] = useState<Record<ContactTextKey, string>>({
    email: contactSet.email,
  });
  const [is18OrOlder, setIs18OrOlder] = useState(contactSet.is18OrOlder);
  const [is21OrOlder, setIs21OrOlder] = useState(contactSet.is21OrOlder);
  const [availability, setAvailability] = useState<AvailabilitySlot[]>(
    contactSet.availability,
  );
  const [hours, setHours] = useState<AvailabilityHours[]>(
    contactSet.availabilityHours,
  );

  const [ageWarning, setAgeWarning] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);

  // The dialog stays mounted in ManagerTab and the card modal swaps roadies in
  // place, so re-seed every field from the current roadie whenever the roadie
  // or its stored answers change. This keeps a second roadie's form showing
  // their own answers instead of the previous roadie's.
  useEffect(() => {
    const name = splitName(roadie.profile.name);
    setProfile({
      firstName: name.firstName,
      lastName: name.lastName,
      preferredName: roadie.profile.preferredName ?? "",
      hometown: roadie.profile.hometown ?? "",
      positionAppliedFor: roadie.profile.positionAppliedFor ?? "",
      hobbies: roadie.profile.hobbies ?? "",
      favoriteSnack: roadie.profile.favoriteSnack ?? "",
      favoriteTeam: roadie.profile.favoriteTeam ?? "",
      favoriteDrink: roadie.profile.favoriteDrink ?? "",
      favoriteColor: roadie.profile.favoriteColor ?? "",
      funFact: roadie.profile.funFact ?? "",
      goalHere: roadie.profile.goalHere ?? "",
    });
    setShirtSize(roadie.profile.shirtSize ?? "");
    setHatSize(roadie.profile.hatSize ?? "");
    setShiftsWanted(roadie.profile.shiftsWantedPerWeek?.toString() ?? "");
    setWeekdayLunch(
      roadie.profile.weekdayLunch === undefined
        ? "unset"
        : roadie.profile.weekdayLunch
          ? "yes"
          : "no",
    );
    setContact({
      email: contactSet.email,
    });
    setIs18OrOlder(contactSet.is18OrOlder);
    setIs21OrOlder(contactSet.is21OrOlder);
    setAvailability(contactSet.availability);
    setHours(contactSet.availabilityHours);
    setAgeWarning(null);
  }, [roadie, contactSet]);

  const selectedSlots = useMemo(
    () => new Set(availability.map((slot) => `${slot.day}:${slot.shift}`)),
    [availability],
  );

  const toggleSlot = (day: Weekday, shift: Shift) => {
    setAvailability((current) => {
      const exists = current.some(
        (slot) => slot.day === day && slot.shift === shift,
      );
      return exists
        ? current.filter((slot) => !(slot.day === day && slot.shift === shift))
        : [...current, { day, shift }];
    });
  };

  const tickAnyTime = (day: Weekday) => {
    setAvailability((current) => {
      const next = [...current];
      for (const shift of [Shift.am, Shift.pm]) {
        if (!next.some((slot) => slot.day === day && slot.shift === shift)) {
          next.push({ day, shift });
        }
      }
      return next;
    });
  };

  // The minimum age the roadie's position requires, if any.
  const minimumAge = useMemo(() => {
    const position = (positions ?? []).find(
      (entry) => entry.id === roadie.mainPositionId,
    );
    return position ? position.minimumAge : 0n;
  }, [positions, roadie.mainPositionId]);

  const positionName = useMemo(() => {
    const position = (positions ?? []).find(
      (entry) => entry.id === roadie.mainPositionId,
    );
    return position?.name ?? "";
  }, [positions, roadie.mainPositionId]);

  /** Build the profile with only the fields that changed from the stored one. */
  const buildChangedProfile = (): RoadieProfile => {
    const next: RoadieProfile = { ...roadie.profile };
    const fullName = [profile.firstName.trim(), profile.lastName.trim()]
      .filter(Boolean)
      .join(" ");
    if (fullName !== roadie.profile.name) next.name = fullName;
    const setOpt = (
      key: keyof RoadieProfile,
      value: string,
      current: string | undefined,
    ) => {
      const trimmed = value.trim();
      const nextValue = trimmed === "" ? undefined : trimmed;
      if (nextValue !== current) {
        (next as unknown as Record<string, unknown>)[key] = nextValue;
      }
    };
    setOpt(
      "preferredName",
      profile.preferredName,
      roadie.profile.preferredName,
    );
    setOpt("hometown", profile.hometown, roadie.profile.hometown);
    setOpt(
      "positionAppliedFor",
      profile.positionAppliedFor,
      roadie.profile.positionAppliedFor,
    );
    setOpt("hobbies", profile.hobbies, roadie.profile.hobbies);
    setOpt(
      "favoriteSnack",
      profile.favoriteSnack,
      roadie.profile.favoriteSnack,
    );
    setOpt("favoriteTeam", profile.favoriteTeam, roadie.profile.favoriteTeam);
    setOpt(
      "favoriteDrink",
      profile.favoriteDrink,
      roadie.profile.favoriteDrink,
    );
    setOpt(
      "favoriteColor",
      profile.favoriteColor,
      roadie.profile.favoriteColor,
    );
    setOpt("funFact", profile.funFact, roadie.profile.funFact);
    setOpt("goalHere", profile.goalHere, roadie.profile.goalHere);
    if ((shirtSize || undefined) !== roadie.profile.shirtSize) {
      next.shirtSize = shirtSize || undefined;
    }
    if ((hatSize || undefined) !== roadie.profile.hatSize) {
      next.hatSize = hatSize || undefined;
    }
    const shifts = Number.parseInt(shiftsWanted, 10);
    const nextShifts = Number.isNaN(shifts) ? undefined : BigInt(shifts);
    if (nextShifts !== roadie.profile.shiftsWantedPerWeek) {
      next.shiftsWantedPerWeek = nextShifts;
    }
    const nextLunch =
      weekdayLunch === "unset" ? undefined : weekdayLunch === "yes";
    if (nextLunch !== roadie.profile.weekdayLunch) {
      next.weekdayLunch = nextLunch;
    }
    return next;
  };

  /** Build the contact set with only the fields that changed. */
  const buildChangedContactSet = (): ContactSet => {
    const next: ContactSet = { ...contactSet };
    if (contact.email.trim() !== contactSet.email) {
      next.email = contact.email.trim();
    }
    if (is18OrOlder !== contactSet.is18OrOlder) {
      next.is18OrOlder = is18OrOlder;
    }
    if (is21OrOlder !== contactSet.is21OrOlder) {
      next.is21OrOlder = is21OrOlder;
    }
    next.availability = availability;
    next.availabilityHours = hours;
    return next;
  };

  const hasChanges = (): boolean => {
    const nextProfile = buildChangedProfile();
    const nextContact = buildChangedContactSet();
    return (
      JSON.stringify(nextProfile) !== JSON.stringify(roadie.profile) ||
      nextContact.email !== contactSet.email ||
      nextContact.is18OrOlder !== contactSet.is18OrOlder ||
      nextContact.is21OrOlder !== contactSet.is21OrOlder ||
      JSON.stringify(nextContact.availability) !==
        JSON.stringify(contactSet.availability) ||
      JSON.stringify(nextContact.availabilityHours) !==
        JSON.stringify(contactSet.availabilityHours)
    );
  };

  const submit = () => {
    const nextProfile = buildChangedProfile();
    const nextContact = buildChangedContactSet();
    edit.mutate(
      { id: roadie.id, profile: nextProfile, contactSet: nextContact },
      {
        onSuccess: () => {
          onOpenChange(false);
        },
      },
    );
  };

  const handleSave = () => {
    // Age gate: the stored age answers must meet the position's minimum age.
    // A minimum of 21 needs the 21-or-older answer, 18 needs the 18-or-older
    // answer, and 16 (or lower) accepts anyone. A refusal holds the save until
    // the manager acknowledges the warning.
    const tooYoung =
      (minimumAge >= 21n && !is21OrOlder) ||
      (minimumAge >= 18n && !is18OrOlder);
    if (tooYoung) {
      setAgeWarning(t("roadie.answers.ageWarning", { position: positionName }));
      return;
    }
    setAgeWarning(null);
    submit();
  };

  const busy = edit.isPending || setPhoto.isPending;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          data-ocid="roadie.answers.dialog"
          className="max-h-[92dvh] w-[calc(100vw-2rem)] max-w-2xl overflow-y-auto p-5"
        >
          <DialogHeader>
            <DialogTitle className="font-display text-lg font-bold uppercase tracking-tight">
              {t("roadie.answers.title")}
            </DialogTitle>
            <DialogDescription className="text-sm text-muted-foreground">
              {t("roadie.answers.body")}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-3">
              <Button
                type="button"
                variant="outline"
                className="touch-target rounded-full"
                data-ocid="roadie.answers.photo_button"
                onClick={() => setPhotoOpen(true)}
              >
                <Camera className="mr-2 h-4 w-4" aria-hidden="true" />
                {t("roadie.answers.photo")}
              </Button>
              <p className="min-w-0 flex-1 text-xs text-muted-foreground">
                {t("roadie.answers.photoHint")}
              </p>
            </div>

            <FormSection title={t("roadie.answers.section.person")}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  id="answers-first-name"
                  label={t("roadie.answers.field.firstName")}
                  value={profile.firstName}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, firstName: value }))
                  }
                  ocid="roadie.answers.first_name_input"
                />
                <TextField
                  id="answers-last-name"
                  label={t("roadie.answers.field.lastName")}
                  value={profile.lastName}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, lastName: value }))
                  }
                  ocid="roadie.answers.last_name_input"
                />
                <TextField
                  id="answers-preferred-name"
                  label={t("roadie.answers.field.preferredName")}
                  value={profile.preferredName}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      preferredName: value,
                    }))
                  }
                  ocid="roadie.answers.preferred_name_input"
                />
                <TextField
                  id="answers-hometown"
                  label={t("roadie.answers.field.hometown")}
                  value={profile.hometown}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, hometown: value }))
                  }
                  ocid="roadie.answers.hometown_input"
                />
                <TextField
                  id="answers-position"
                  label={t("roadie.answers.field.positionAppliedFor")}
                  value={profile.positionAppliedFor}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      positionAppliedFor: value,
                    }))
                  }
                  ocid="roadie.answers.position_input"
                />
                <TextField
                  id="answers-shifts"
                  label={t("roadie.answers.field.shiftsWanted")}
                  value={shiftsWanted}
                  type="number"
                  onChange={setShiftsWanted}
                  ocid="roadie.answers.shifts_input"
                />
                <div className="space-y-1.5">
                  <Label htmlFor="answers-weekday-lunch">
                    {t("roadie.answers.field.weekdayLunch")}
                  </Label>
                  <Select
                    value={weekdayLunch}
                    onValueChange={(next) =>
                      setWeekdayLunch(next as "yes" | "no" | "unset")
                    }
                  >
                    <SelectTrigger
                      id="answers-weekday-lunch"
                      data-ocid="roadie.answers.weekday_lunch.select"
                      className="touch-target w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="unset">
                        {t("roadie.answers.field.notSet")}
                      </SelectItem>
                      <SelectItem value="yes">
                        {t("roadie.answers.field.yes")}
                      </SelectItem>
                      <SelectItem value="no">
                        {t("roadie.answers.field.no")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="answers-shirt-size">
                    {t("roadie.answers.field.shirtSize")}
                  </Label>
                  <Select
                    value={shirtSize || undefined}
                    onValueChange={setShirtSize}
                  >
                    <SelectTrigger
                      id="answers-shirt-size"
                      data-ocid="roadie.answers.shirt_size.select"
                      className="touch-target w-full"
                    >
                      <SelectValue
                        placeholder={t(
                          "roadie.answers.field.selectPlaceholder",
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {SHIRT_SIZES.map((size) => (
                        <SelectItem key={size} value={size}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="answers-hat-size">
                    {t("roadie.answers.field.hatSize")}
                  </Label>
                  <Select
                    value={hatSize || undefined}
                    onValueChange={setHatSize}
                  >
                    <SelectTrigger
                      id="answers-hat-size"
                      data-ocid="roadie.answers.hat_size.select"
                      className="touch-target w-full"
                    >
                      <SelectValue
                        placeholder={t(
                          "roadie.answers.field.selectPlaceholder",
                        )}
                      />
                    </SelectTrigger>
                    <SelectContent>
                      {HAT_SIZES.map((size) => (
                        <SelectItem key={size} value={size}>
                          {size}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextAreaField
                  id="answers-hobbies"
                  label={t("roadie.answers.field.hobbies")}
                  value={profile.hobbies}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, hobbies: value }))
                  }
                  ocid="roadie.answers.hobbies_input"
                />
                <TextAreaField
                  id="answers-favorite-snack"
                  label={t("roadie.answers.field.favoriteSnack")}
                  value={profile.favoriteSnack}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      favoriteSnack: value,
                    }))
                  }
                  ocid="roadie.answers.favorite_snack_input"
                />
                <TextAreaField
                  id="answers-favorite-team"
                  label={t("roadie.answers.field.favoriteTeam")}
                  value={profile.favoriteTeam}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      favoriteTeam: value,
                    }))
                  }
                  ocid="roadie.answers.favorite_team_input"
                />
                <TextAreaField
                  id="answers-favorite-drink"
                  label={t("roadie.answers.field.favoriteDrink")}
                  value={profile.favoriteDrink}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      favoriteDrink: value,
                    }))
                  }
                  ocid="roadie.answers.favorite_drink_input"
                />
                <TextAreaField
                  id="answers-favorite-color"
                  label={t("roadie.answers.field.favoriteColor")}
                  value={profile.favoriteColor}
                  onChange={(value) =>
                    setProfile((current) => ({
                      ...current,
                      favoriteColor: value,
                    }))
                  }
                  ocid="roadie.answers.favorite_color_input"
                />
                <TextAreaField
                  id="answers-fun-fact"
                  label={t("roadie.answers.field.funFact")}
                  value={profile.funFact}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, funFact: value }))
                  }
                  ocid="roadie.answers.fun_fact_input"
                />
                <TextAreaField
                  id="answers-goal-here"
                  label={t("roadie.answers.field.goalHere")}
                  value={profile.goalHere}
                  onChange={(value) =>
                    setProfile((current) => ({ ...current, goalHere: value }))
                  }
                  ocid="roadie.answers.goal_here_input"
                />
              </div>
            </FormSection>

            <FormSection title={t("roadie.answers.section.contact")}>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <TextField
                  id="answers-email"
                  label={t("roadie.answers.field.email")}
                  value={contact.email}
                  type="email"
                  onChange={(value) =>
                    setContact((current) => ({ ...current, email: value }))
                  }
                  ocid="roadie.answers.email_input"
                />
                <div className="space-y-1.5">
                  <Label htmlFor="answers-is18">
                    {t("roadie.answers.field.is18OrOlder")}
                  </Label>
                  <Select
                    value={is18OrOlder ? "yes" : "no"}
                    onValueChange={(next) => {
                      setIs18OrOlder(next === "yes");
                      setAgeWarning(null);
                    }}
                  >
                    <SelectTrigger
                      id="answers-is18"
                      data-ocid="roadie.answers.is18_select"
                      className="touch-target w-full"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yes">
                        {t("roadie.answers.field.yes")}
                      </SelectItem>
                      <SelectItem value="no">
                        {t("roadie.answers.field.no")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                {is18OrOlder && (
                  <div className="space-y-1.5">
                    <Label htmlFor="answers-is21">
                      {t("roadie.answers.field.is21OrOlder")}
                    </Label>
                    <Select
                      value={is21OrOlder ? "yes" : "no"}
                      onValueChange={(next) => {
                        setIs21OrOlder(next === "yes");
                        setAgeWarning(null);
                      }}
                    >
                      <SelectTrigger
                        id="answers-is21"
                        data-ocid="roadie.answers.is21_select"
                        className="touch-target w-full"
                      >
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">
                          {t("roadie.answers.field.yes")}
                        </SelectItem>
                        <SelectItem value="no">
                          {t("roadie.answers.field.no")}
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>
            </FormSection>

            <FormSection title={t("roadie.answers.section.availability")}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[24rem] border-collapse text-sm">
                  <caption className="sr-only">
                    {t("roadie.field.availability")}
                  </caption>
                  <thead>
                    <tr>
                      <th
                        scope="col"
                        className="border-b border-border px-2 py-2 text-left font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                      >
                        {t("roadie.field.availability")}
                      </th>
                      {[Shift.am, Shift.pm].map((shift) => (
                        <th
                          key={shift}
                          scope="col"
                          className="border-b border-border px-2 py-2 text-center font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                        >
                          {shift === Shift.am
                            ? t("roadie.shift.am")
                            : t("roadie.shift.pm")}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {WEEKDAYS.map((day) => (
                      <tr key={day.value}>
                        <th
                          scope="row"
                          className="border-b border-border px-2 py-2 text-left font-medium text-foreground"
                        >
                          {t(day.labelKey)}
                        </th>
                        {[Shift.am, Shift.pm].map((shift) => {
                          const key = `${day.value}:${shift}`;
                          const checked = selectedSlots.has(key);
                          return (
                            <td
                              key={shift}
                              className="border-b border-border px-2 py-2 text-center"
                            >
                              <button
                                type="button"
                                aria-pressed={checked}
                                aria-label={`${t(day.labelKey)} ${
                                  shift === Shift.am
                                    ? t("roadie.shift.am")
                                    : t("roadie.shift.pm")
                                }`}
                                data-ocid={`roadie.answers.slot.${day.value}.${shift}`}
                                onClick={() => toggleSlot(day.value, shift)}
                                className={cn(
                                  "inline-flex h-11 w-11 items-center justify-center rounded-full border transition-colors",
                                  checked
                                    ? "border-accent bg-accent text-accent-foreground"
                                    : "border-input bg-background text-muted-foreground hover:bg-muted",
                                )}
                              >
                                <span
                                  className={cn(
                                    "h-3 w-3 rounded-full",
                                    checked
                                      ? "bg-accent-foreground"
                                      : "bg-muted",
                                  )}
                                />
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <AvailabilityHoursEditor
                value={hours}
                onChange={setHours}
                onAnyTime={tickAnyTime}
                disabled={busy}
                ocidPrefix="roadie.answers.availability"
              />
            </FormSection>

            {ageWarning && (
              <div
                role="alert"
                data-ocid="roadie.answers.age_warning"
                className="space-y-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4"
              >
                <p className="font-display text-sm font-semibold uppercase tracking-wide text-destructive">
                  {t("roadie.answers.ageTitle")}
                </p>
                <p className="text-sm text-foreground">{ageWarning}</p>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    className="touch-target"
                    data-ocid="roadie.answers.age_cancel_button"
                    onClick={() => setAgeWarning(null)}
                  >
                    {t("roadie.answers.ageCancel")}
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    className="touch-target"
                    data-ocid="roadie.answers.age_acknowledge_button"
                    disabled={busy}
                    onClick={() => {
                      setAgeWarning(null);
                      submit();
                    }}
                  >
                    {t("roadie.answers.ageAcknowledge")}
                  </Button>
                </div>
              </div>
            )}

            {edit.isError && (
              <p
                role="alert"
                data-ocid="roadie.answers.error_state"
                className="text-sm text-destructive"
              >
                {t("roadie.answers.error")}
              </p>
            )}
          </div>

          <DialogFooter className="flex-wrap gap-2">
            <Button
              type="button"
              variant="outline"
              className="touch-target"
              data-ocid="roadie.answers.cancel_button"
              onClick={() => onOpenChange(false)}
              disabled={busy}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="button"
              className="touch-target"
              data-ocid="roadie.answers.save_button"
              onClick={handleSave}
              disabled={busy || !hasChanges()}
            >
              {edit.isPending && (
                <Loader2
                  className="mr-2 h-4 w-4 animate-spin"
                  aria-hidden="true"
                />
              )}
              {t("roadie.answers.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <PhotoCropDialog
        open={photoOpen}
        onOpenChange={setPhotoOpen}
        initialFile={refToFile(roadie.photoOriginal)}
        saving={setPhoto.isPending}
        error={setPhoto.isError}
        onSaved={(photo) => {
          setPhoto.mutate(
            { id: roadie.id, photo },
            {
              onSuccess: () => setPhotoOpen(false),
            },
          );
        }}
      />
    </>
  );
}
