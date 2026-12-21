import { KioskField } from "@/components/kiosk/KioskField";
import { useKioskCopy } from "@/components/kiosk/copy";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type AgeAnswer = "" | "yes" | "no";

export interface KioskContact {
  email: string;
  is18OrOlder: AgeAnswer;
  is21OrOlder: AgeAnswer;
}

export const EMPTY_CONTACT: KioskContact = {
  email: "",
  is18OrOlder: "",
  is21OrOlder: "",
};

/** A required yes/no question rendered as two large touch targets. */
function AgeQuestion({
  id,
  label,
  hint,
  value,
  error,
  onChange,
}: {
  id: string;
  label: string;
  hint?: string;
  value: AgeAnswer;
  error?: string;
  onChange: (next: AgeAnswer) => void;
}) {
  const t = useKioskCopy();
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="font-display text-sm uppercase tracking-wide">
        {label}
        <span className="text-primary" aria-hidden="true">
          *
        </span>
      </legend>
      <div className="flex gap-2">
        {(["yes", "no"] as const).map((choice) => (
          <button
            key={choice}
            type="button"
            data-ocid={`kiosk.${id}.${choice}`}
            aria-pressed={value === choice}
            onClick={() => onChange(choice)}
            className={cn(
              "touch-target flex-1 rounded-md border px-4 font-display text-sm font-semibold uppercase tracking-wider transition-colors",
              value === choice
                ? "border-primary bg-primary text-primary-foreground"
                : "border-input bg-card text-foreground hover:bg-muted",
            )}
          >
            {choice === "yes" ? t("common.yes") : t("common.no")}
          </button>
        ))}
      </div>
      {hint && !error && (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
      {error && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {error}
        </p>
      )}
    </fieldset>
  );
}

/** Contact step: email plus the two required age questions. */
export function KioskContactStep({
  value,
  onChange,
  errors,
}: {
  value: KioskContact;
  onChange: (next: KioskContact) => void;
  errors: Partial<Record<keyof KioskContact, string>>;
}) {
  const t = useKioskCopy();
  const set = <K extends keyof KioskContact>(key: K, next: KioskContact[K]) => {
    onChange({ ...value, [key]: next });
  };

  // Answering No to "18 or older" forces "21 or older" to No and hides it.
  const set18 = (next: AgeAnswer) => {
    if (next === "no") {
      onChange({ ...value, is18OrOlder: "no", is21OrOlder: "no" });
    } else {
      onChange({ ...value, is18OrOlder: next });
    }
  };

  return (
    <div className="space-y-6" data-ocid="kiosk.contact_step">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          {t("contact.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("contact.body")}</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <KioskField
          id="kiosk-email"
          label={t("field.email")}
          required
          error={errors.email}
        >
          <Input
            id="kiosk-email"
            data-ocid="kiosk.email.input"
            type="email"
            inputMode="email"
            autoComplete="off"
            value={value.email}
            aria-invalid={!!errors.email}
            onChange={(e) => set("email", e.target.value)}
            className="touch-target"
          />
        </KioskField>

        <AgeQuestion
          id="age18"
          label={t("field.is18OrOlder")}
          hint={t("field.ageHint")}
          value={value.is18OrOlder}
          error={errors.is18OrOlder}
          onChange={set18}
        />

        {value.is18OrOlder === "yes" && (
          <AgeQuestion
            id="age21"
            label={t("field.is21OrOlder")}
            value={value.is21OrOlder}
            error={errors.is21OrOlder}
            onChange={(next) => set("is21OrOlder", next)}
          />
        )}
      </div>
    </div>
  );
}
