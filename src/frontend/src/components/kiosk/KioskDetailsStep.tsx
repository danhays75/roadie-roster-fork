import type { PpClassOption } from "@/backend";
import { KioskField } from "@/components/kiosk/KioskField";
import { KIOSK_OTHER, KioskSelect } from "@/components/kiosk/KioskSelect";
import { hatSizeLabel, useKioskCopy } from "@/components/kiosk/copy";
import { HAT_SIZES, SHIRT_SIZES } from "@/components/roadie/constants";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { usePositionOptions } from "@/hooks/useQueries";
import { formatPpClassWithPast } from "@/lib/ppClass";
import { cn } from "@/lib/utils";

/** Popular candies, alphabetical, with "Other" always last. */
export const CANDY_OPTIONS = [
  "3 Musketeers",
  "Almond Joy",
  "Baby Ruth",
  "Butterfinger",
  "Candy Corn",
  "Dots",
  "Heath",
  "Hershey's Milk Chocolate",
  "Hershey's Kisses",
  "Jolly Ranchers",
  "Junior Mints",
  "Kit Kat",
  "Laffy Taffy",
  "Lemonheads",
  "Life Savers",
  "M&M's",
  "Peanut M&M's",
  "Mike and Ike",
  "Milk Duds",
  "Milky Way",
  "Mounds",
  "Nerds",
  "Payday",
  "Peppermint Patty",
  "Pixy Stix",
  "Reese's Peanut Butter Cups",
  "Reese's Pieces",
  "Rolo",
  "Skittles",
  "Snickers",
  "Sour Patch Kids",
  "Starburst",
  "Swedish Fish",
  "Sweet Tarts",
  "Take 5",
  "Tootsie Roll",
  "Twix",
  "Twizzlers",
  "Warheads",
  "Whoppers",
  "York Peppermint Pattie",
] as const;

/** Sentinel value for the "Other" candy choice. */
export const CANDY_OTHER = KIOSK_OTHER;

/** Popular drinks, alphabetical, with "Other" always last. */
export const DRINK_OPTIONS = [
  "5-hour Energy",
  "A&W Root Beer",
  "Alani Nu",
  "Arizona Iced Tea",
  "Bang",
  "Barq's Root Beer",
  "Body Armor",
  "Bubly",
  "C4 Energy",
  "Celsius",
  "Coca-Cola",
  "Coffee",
  "Coke Zero",
  "Diet Coke",
  "Diet Dr Pepper",
  "Dr Pepper",
  "Fanta",
  "Gatorade",
  "Ghost Energy",
  "Ginger Ale",
  "Hot Chocolate",
  "Iced Coffee",
  "Kool-Aid",
  "La Croix",
  "Lemonade",
  "Liquid I.V.",
  "Milk",
  "Monster",
  "Monster Ultra",
  "Mountain Dew",
  "Mug Root Beer",
  "Orange Juice",
  "Pepsi",
  "Powerade",
  "Prime",
  "Red Bull",
  "Reign",
  "Rockstar",
  "Smoothie",
  "Sparkling Water",
  "Sprite",
  "Starbucks Frappuccino",
  "Sweet Tea",
  "Unsweet Tea",
  "Vitamin Water",
  "Water",
] as const;

/** Sentinel value for the "Other" drink choice. */
export const DRINK_OTHER = KIOSK_OTHER;

export interface KioskDetails {
  firstName: string;
  lastName: string;
  preferredName: string;
  hometown: string;
  hobbies: string;
  favoriteMovie: string;
  /** The chosen candy, or the typed text when "Other" is selected. */
  favoriteSnack: string;
  /** The candy dropdown choice; `CANDY_OTHER` reveals the text box. */
  candyChoice: string;
  favoriteTeam: string;
  /** The chosen drink, or the typed text when "Other" is selected. */
  favoriteDrink: string;
  /** The drink dropdown choice; `DRINK_OTHER` reveals the text box. */
  drinkChoice: string;
  favoriteColor: string;
  funFact: string;
  goalHere: string;
  positionAppliedFor: string;
  /** The chosen P&P class event id, or "" when none is picked. */
  ppClassEventId: string;
  shirtSize: string;
  hatSize: string;
  shiftsWantedPerWeek: string;
  weekdayLunch: "" | "yes" | "no";
}

export const EMPTY_DETAILS: KioskDetails = {
  firstName: "",
  lastName: "",
  preferredName: "",
  hometown: "",
  hobbies: "",
  favoriteMovie: "",
  favoriteSnack: "",
  candyChoice: "",
  favoriteTeam: "",
  favoriteDrink: "",
  drinkChoice: "",
  favoriteColor: "",
  funFact: "",
  goalHere: "",
  positionAppliedFor: "",
  ppClassEventId: "",
  shirtSize: "",
  hatSize: "",
  shiftsWantedPerWeek: "",
  weekdayLunch: "",
};

/** Details step: identity, personality and role preferences. */
export function KioskDetailsStep({
  value,
  onChange,
  errors,
  ppClasses,
  timeZone,
}: {
  value: KioskDetails;
  onChange: (next: KioskDetails) => void;
  errors: Partial<Record<keyof KioskDetails, string>>;
  ppClasses: PpClassOption[];
  timeZone?: string;
}) {
  const t = useKioskCopy();
  const { data: positions } = usePositionOptions();
  const set = <K extends keyof KioskDetails>(key: K, next: KioskDetails[K]) => {
    onChange({ ...value, [key]: next });
  };
  const hasPpClasses = ppClasses.length > 0;

  return (
    <div className="space-y-6" data-ocid="kiosk.details_step">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          {t("details.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("details.body")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <KioskField
          id="kiosk-name"
          label={t("field.firstName")}
          required
          error={errors.firstName}
        >
          <Input
            id="kiosk-name"
            data-ocid="kiosk.name.input"
            value={value.firstName}
            autoComplete="given-name"
            aria-invalid={!!errors.firstName}
            onChange={(e) => set("firstName", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <KioskField
          id="kiosk-last-name"
          label={t("field.lastName")}
          required
          error={errors.lastName}
        >
          <Input
            id="kiosk-last-name"
            data-ocid="kiosk.last_name.input"
            value={value.lastName}
            autoComplete="family-name"
            aria-invalid={!!errors.lastName}
            onChange={(e) => set("lastName", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <KioskField
          id="kiosk-preferred"
          label={t("field.preferredName")}
          hint={t("field.preferredNameHint")}
        >
          <Input
            id="kiosk-preferred"
            data-ocid="kiosk.preferred_name.input"
            value={value.preferredName}
            autoComplete="off"
            onChange={(e) => set("preferredName", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <KioskField id="kiosk-hometown" label={t("field.hometown")}>
          <Input
            id="kiosk-hometown"
            data-ocid="kiosk.hometown.input"
            value={value.hometown}
            autoComplete="off"
            onChange={(e) => set("hometown", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <KioskField
          id="kiosk-position"
          label={t("field.position")}
          required
          error={errors.positionAppliedFor}
        >
          <KioskSelect
            id="kiosk-position"
            ocid="kiosk.position.select"
            value={value.positionAppliedFor}
            onValueChange={(next) => set("positionAppliedFor", next)}
            placeholder={t("field.positionPlaceholder")}
            options={(positions ?? []).map((position) => position.name)}
            invalid={!!errors.positionAppliedFor}
          />
        </KioskField>

        {hasPpClasses && (
          <KioskField
            id="kiosk-pp-class"
            label={t("field.ppClass")}
            required
            error={errors.ppClassEventId}
            className="sm:col-span-2"
          >
            <div
              role="radiogroup"
              aria-labelledby="kiosk-pp-class"
              aria-invalid={!!errors.ppClassEventId}
              data-ocid="kiosk.pp_class.select"
              className="max-h-[50vh] space-y-2 overflow-y-auto overscroll-contain rounded-md border border-input bg-card p-2 [touch-action:pan-y]"
            >
              {ppClasses.map((option) => {
                const full = Number(option.seatsLeft) <= 0;
                const selected = value.ppClassEventId === String(option.id);
                return (
                  <label
                    key={String(option.id)}
                    data-ocid={`kiosk.pp_class.option.${String(option.id)}`}
                    className={cn(
                      "touch-target flex w-full cursor-pointer flex-col gap-0.5 rounded-md border px-4 py-3 text-left transition-colors",
                      full
                        ? "cursor-not-allowed border-border bg-muted text-muted-foreground opacity-70"
                        : selected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-card text-foreground hover:bg-muted",
                    )}
                  >
                    <input
                      type="radio"
                      name="kiosk-pp-class"
                      value={String(option.id)}
                      checked={selected}
                      disabled={full}
                      onChange={() => set("ppClassEventId", String(option.id))}
                      className="sr-only"
                    />
                    <span className="font-display text-sm font-semibold uppercase tracking-wide">
                      {formatPpClassWithPast(
                        option,
                        timeZone,
                        t("field.ppClassPast"),
                      )}
                    </span>
                    <span
                      className={cn(
                        "text-xs",
                        selected
                          ? "text-primary-foreground/90"
                          : "text-muted-foreground",
                      )}
                    >
                      {full
                        ? t("field.ppClassFull")
                        : Number(option.seatsLeft) === 1
                          ? t("field.ppClassSeatLeft")
                          : t("field.ppClassSeatsLeft", {
                              count: Number(option.seatsLeft),
                            })}
                    </span>
                  </label>
                );
              })}
            </div>
          </KioskField>
        )}

        <KioskField id="kiosk-shirt" label={t("field.shirtSize")}>
          <Select
            value={value.shirtSize || undefined}
            onValueChange={(next) => set("shirtSize", next)}
          >
            <SelectTrigger
              id="kiosk-shirt"
              data-ocid="kiosk.shirt_size.select"
              className="touch-target w-full"
            >
              <SelectValue placeholder={t("field.selectPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {SHIRT_SIZES.map((size) => (
                <SelectItem key={size} value={size}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </KioskField>

        <KioskField id="kiosk-hat" label={t("field.hatSize")}>
          <Select
            value={value.hatSize || undefined}
            onValueChange={(next) => set("hatSize", next)}
          >
            <SelectTrigger
              id="kiosk-hat"
              data-ocid="kiosk.hat_size.select"
              className="touch-target w-full"
            >
              <SelectValue placeholder={t("field.selectPlaceholder")} />
            </SelectTrigger>
            <SelectContent>
              {HAT_SIZES.map((size) => (
                <SelectItem key={size} value={size}>
                  {hatSizeLabel(size, t)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </KioskField>

        <KioskField
          id="kiosk-shifts"
          label={t("field.shiftsWanted")}
          hint={t("field.shiftsWantedHint")}
        >
          <Input
            id="kiosk-shifts"
            data-ocid="kiosk.shifts_wanted.input"
            type="number"
            inputMode="numeric"
            min={0}
            max={7}
            autoComplete="off"
            value={value.shiftsWantedPerWeek}
            aria-invalid={!!errors.shiftsWantedPerWeek}
            onChange={(e) => set("shiftsWantedPerWeek", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <fieldset className="flex flex-col gap-1.5">
          <legend className="font-display text-sm uppercase tracking-wide">
            {t("field.weekdayLunch")}
          </legend>
          <div className="flex gap-2">
            {(["yes", "no"] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                data-ocid={`kiosk.weekday_lunch.${choice}`}
                aria-pressed={value.weekdayLunch === choice}
                onClick={() => set("weekdayLunch", choice)}
                className={cn(
                  "touch-target flex-1 rounded-md border px-4 font-display text-sm font-semibold uppercase tracking-wider transition-colors",
                  value.weekdayLunch === choice
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-input bg-card text-foreground hover:bg-muted",
                )}
              >
                {choice === "yes" ? t("common.yes") : t("common.no")}
              </button>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">
            {t("field.weekdayLunchHint")}
          </p>
        </fieldset>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <KioskField id="kiosk-hobbies" label={t("field.hobbies")}>
          <Textarea
            id="kiosk-hobbies"
            data-ocid="kiosk.hobbies.textarea"
            value={value.hobbies}
            rows={2}
            autoComplete="off"
            onChange={(e) => set("hobbies", e.target.value)}
          />
        </KioskField>

        <KioskField id="kiosk-snack" label={t("field.favoriteSnack")}>
          <KioskSelect
            id="kiosk-snack"
            ocid="kiosk.favorite_snack.select"
            value={value.candyChoice}
            onValueChange={(next) => {
              if (next === CANDY_OTHER) {
                onChange({ ...value, candyChoice: next, favoriteSnack: "" });
              } else {
                onChange({ ...value, candyChoice: next, favoriteSnack: next });
              }
            }}
            placeholder={t("field.selectPlaceholder")}
            options={CANDY_OPTIONS}
            otherLabel={t("field.candyOther")}
            searchable
            searchPlaceholder={t("field.searchPlaceholder")}
          />
          {value.candyChoice === CANDY_OTHER && (
            <Input
              id="kiosk-snack-other"
              data-ocid="kiosk.favorite_snack_other.input"
              value={value.favoriteSnack}
              placeholder={t("field.favoriteSnackOtherPlaceholder")}
              autoComplete="off"
              aria-label={t("field.favoriteSnackOther")}
              onChange={(e) => set("favoriteSnack", e.target.value)}
              className="touch-target mt-2"
            />
          )}
        </KioskField>

        <KioskField id="kiosk-team" label={t("field.favoriteTeam")}>
          <Textarea
            id="kiosk-team"
            data-ocid="kiosk.favorite_team.textarea"
            value={value.favoriteTeam}
            placeholder={t("field.favoriteTeamPlaceholder")}
            rows={2}
            autoComplete="off"
            onChange={(e) => set("favoriteTeam", e.target.value)}
          />
        </KioskField>

        <KioskField id="kiosk-drink" label={t("field.favoriteDrink")}>
          <KioskSelect
            id="kiosk-drink"
            ocid="kiosk.favorite_drink.select"
            value={value.drinkChoice}
            onValueChange={(next) => {
              if (next === DRINK_OTHER) {
                onChange({ ...value, drinkChoice: next, favoriteDrink: "" });
              } else {
                onChange({ ...value, drinkChoice: next, favoriteDrink: next });
              }
            }}
            placeholder={t("field.selectPlaceholder")}
            options={DRINK_OPTIONS}
            otherLabel={t("field.drinkOther")}
            searchable
            searchPlaceholder={t("field.searchPlaceholder")}
          />
          {value.drinkChoice === DRINK_OTHER && (
            <Input
              id="kiosk-drink-other"
              data-ocid="kiosk.favorite_drink_other.input"
              value={value.favoriteDrink}
              placeholder={t("field.favoriteDrinkOtherPlaceholder")}
              autoComplete="off"
              aria-label={t("field.favoriteDrinkOther")}
              onChange={(e) => set("favoriteDrink", e.target.value)}
              className="touch-target mt-2"
            />
          )}
        </KioskField>

        <KioskField id="kiosk-color" label={t("field.favoriteColor")}>
          <Textarea
            id="kiosk-color"
            data-ocid="kiosk.favorite_color.textarea"
            value={value.favoriteColor}
            placeholder={t("field.favoriteColorPlaceholder")}
            rows={2}
            autoComplete="off"
            onChange={(e) => set("favoriteColor", e.target.value)}
          />
        </KioskField>

        <KioskField id="kiosk-funfact" label={t("field.funFact")}>
          <Textarea
            id="kiosk-funfact"
            data-ocid="kiosk.fun_fact.textarea"
            value={value.funFact}
            rows={2}
            autoComplete="off"
            onChange={(e) => set("funFact", e.target.value)}
          />
        </KioskField>
      </div>

      <KioskField id="kiosk-goal" label={t("field.goalHere")}>
        <Textarea
          id="kiosk-goal"
          data-ocid="kiosk.goal_here.textarea"
          value={value.goalHere}
          rows={3}
          autoComplete="off"
          onChange={(e) => set("goalHere", e.target.value)}
        />
      </KioskField>
    </div>
  );
}
