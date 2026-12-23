import {
  type AvailabilityHours,
  type AvailabilitySlot,
  type ContactSet,
  type RoadieProfile,
  type Shift,
  type Weekday,
  createActor,
} from "@/backend";
import { StoreLogo } from "@/components/StoreLogo";
import {
  KioskAvailabilityStep,
  slotKey,
} from "@/components/kiosk/KioskAvailabilityStep";
import {
  EMPTY_CONTACT,
  type KioskContact,
  KioskContactStep,
} from "@/components/kiosk/KioskContactStep";
import {
  EMPTY_DETAILS,
  type KioskDetails,
  KioskDetailsStep,
} from "@/components/kiosk/KioskDetailsStep";
import {
  type KioskPhoto,
  KioskPhotoStep,
} from "@/components/kiosk/KioskPhotoStep";
import { KioskProgress } from "@/components/kiosk/KioskProgress";
import { KioskReviewStep } from "@/components/kiosk/KioskReviewStep";
import { KioskSignatureStep } from "@/components/kiosk/KioskSignatureStep";
import { KioskSuccess } from "@/components/kiosk/KioskSuccess";
import { useKioskCopy } from "@/components/kiosk/copy";
import { Button } from "@/components/ui/button";
import { useI18n } from "@/hooks/useI18n";
import { usePpClassOptions, useStoreInfo } from "@/hooks/useQueries";
import { fileToRef, makeThumbnail, resizeImageFile } from "@/lib/format";
import { formatPpClass } from "@/lib/ppClass";
import { cn } from "@/lib/utils";
import { useActor } from "@caffeineai/core-infrastructure";
import { useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  Clock,
  PenLine,
  Send,
  UserRound,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

type Phase = "welcome" | "form" | "success";

const STEP_KEYS = [
  "step.photo",
  "step.details",
  "step.contact",
  "step.availability",
  "step.signature",
  "step.review",
] as const;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_SHIFTS = 7;

/** The success screen clears itself after this long. */
const SUCCESS_RESET_MS = 10_000;
/** Any step with no input for this long resets the whole kiosk. */
const IDLE_RESET_MS = 90_000;

/** Build the backend `RoadieProfile` from the collected details. */
function toProfile(details: KioskDetails): RoadieProfile {
  const shifts = Number.parseInt(details.shiftsWantedPerWeek, 10);
  const fullName = [details.firstName.trim(), details.lastName.trim()]
    .filter(Boolean)
    .join(" ");
  return {
    name: fullName,
    preferredName: details.preferredName.trim() || undefined,
    hometown: details.hometown.trim() || undefined,
    hobbies: details.hobbies.trim() || undefined,
    favoriteMovie: details.favoriteMovie.trim() || undefined,
    favoriteSnack: details.favoriteSnack.trim() || undefined,
    favoriteTeam: details.favoriteTeam.trim() || undefined,
    favoriteDrink: details.favoriteDrink.trim() || undefined,
    favoriteColor: details.favoriteColor.trim() || undefined,
    funFact: details.funFact.trim() || undefined,
    goalHere: details.goalHere.trim() || undefined,
    positionAppliedFor: details.positionAppliedFor.trim() || undefined,
    shirtSize: details.shirtSize || undefined,
    hatSize: details.hatSize || undefined,
    shiftsWantedPerWeek: Number.isNaN(shifts) ? undefined : BigInt(shifts),
    weekdayLunch:
      details.weekdayLunch === "" ? undefined : details.weekdayLunch === "yes",
  };
}

/** Build the backend `ContactSet` from the collected contact + availability. */
function toContactSet(
  contact: KioskContact,
  availability: Set<string>,
  availabilityHours: AvailabilityHours[],
): ContactSet {
  const slots: AvailabilitySlot[] = [];
  for (const key of availability) {
    const [day, shift] = key.split("-") as [Weekday, Shift];
    slots.push({ day, shift });
  }
  return {
    email: contact.email.trim(),
    is18OrOlder: contact.is18OrOlder === "yes",
    is21OrOlder: contact.is21OrOlder === "yes",
    availability: slots,
    availabilityHours,
    availabilityResignPending: false,
  };
}

const WELCOME_HIGHLIGHTS = [
  { icon: UserRound, key: "welcome.point1" },
  { icon: Camera, key: "welcome.point2" },
  { icon: Clock, key: "welcome.point3" },
  { icon: PenLine, key: "welcome.point4" },
] as const;

/**
 * The kiosk landing screen: a large centered store logo as the main element
 * above the welcome text, a language switch and a single start action.
 */
function KioskWelcomeScreen({ onStart }: { onStart: () => void }) {
  const { locale, setLocale } = useI18n();
  const t = useKioskCopy();

  return (
    <div
      className="mx-auto flex w-full max-w-2xl flex-col items-center gap-8 py-6 text-center"
      data-ocid="kiosk.welcome"
    >
      <fieldset
        className="flex items-center gap-1 rounded-full border border-border bg-card p-1"
        aria-label={t("lang.label")}
      >
        <legend className="sr-only">{t("lang.label")}</legend>
        {(["en", "es"] as const).map((code) => (
          <button
            key={code}
            type="button"
            data-ocid={`kiosk.lang.${code}`}
            aria-pressed={locale === code}
            onClick={() => setLocale(code)}
            className={cn(
              "touch-target rounded-full px-5 font-display text-sm font-semibold uppercase tracking-wider transition-colors",
              locale === code
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            {code === "en" ? "English" : "Español"}
          </button>
        ))}
      </fieldset>

      <StoreLogo className="h-40 w-auto max-w-full md:h-[200px]" />

      <div className="space-y-3">
        <h1 className="font-display text-4xl font-bold uppercase tracking-tight text-foreground md:text-5xl">
          {t("welcome.title")}
        </h1>
        <p className="mx-auto max-w-xl text-base text-muted-foreground md:text-lg">
          {t("welcome.body")}
        </p>
      </div>

      <ul className="grid w-full gap-3 text-left sm:grid-cols-2">
        {WELCOME_HIGHLIGHTS.map(({ icon: Icon, key }) => (
          <li
            key={key}
            className="flex items-start gap-3 rounded-lg border border-border bg-card p-4 shadow-subtle"
          >
            <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary text-secondary-foreground">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm text-foreground">{t(key)}</span>
          </li>
        ))}
      </ul>

      <Button
        type="button"
        size="lg"
        data-ocid="kiosk.start_button"
        onClick={onStart}
        className="touch-target h-auto min-h-14 w-full max-w-sm rounded-full px-8 py-3 font-display font-semibold uppercase tracking-wider"
      >
        <span className="flex flex-col items-center leading-tight">
          <span className="text-base">{t("welcome.legendaryMain")}</span>
          <span className="text-xs font-medium normal-case tracking-normal opacity-90">
            {t("welcome.legendarySub")}
          </span>
        </span>
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </Button>

      <p className="max-w-md text-xs text-muted-foreground">
        {t("welcome.privacy")}
      </p>
    </div>
  );
}

/** The kiosk self-service sign-up flow. */
export default function KioskPage() {
  const t = useKioskCopy();
  const { setLocale } = useI18n();
  const { actor } = useActor(createActor);
  const { data: storeInfo } = useStoreInfo();
  const { data: ppClasses } = usePpClassOptions();

  const [phase, setPhase] = useState<Phase>("welcome");
  const [step, setStep] = useState(0);
  const [photo, setPhoto] = useState<KioskPhoto | null>(null);
  const [details, setDetails] = useState<KioskDetails>(EMPTY_DETAILS);
  const [contact, setContact] = useState<KioskContact>(EMPTY_CONTACT);
  const [availability, setAvailability] = useState<Set<string>>(new Set());
  const [availabilityHours, setAvailabilityHours] = useState<
    AvailabilityHours[]
  >([]);
  const [signature, setSignature] = useState<File | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const submit = useMutation({
    mutationFn: async () => {
      if (!actor) throw new Error("Backend is not ready");
      // The cropped square is the stored photo and the shrunk uncropped
      // original rides alongside it. A 320×320 thumbnail is made from the
      // cropped square so list tiles load a small image. The signature is
      // resized concurrently so a slow decode on one never delays the others.
      const [photoRef, photoOriginalRef, thumbnailRef, signatureRef] =
        await Promise.all([
          photo ? fileToRef(photo.cropped) : Promise.resolve(null),
          photo ? fileToRef(photo.original) : Promise.resolve(null),
          photo
            ? makeThumbnail(photo.cropped).then(fileToRef)
            : Promise.resolve(null),
          signature
            ? resizeImageFile(signature).then(fileToRef)
            : Promise.resolve(null),
        ]);
      return actor.submitSignup(
        toProfile(details),
        photoRef,
        photoOriginalRef,
        thumbnailRef,
        signatureRef,
        toContactSet(contact, availability, availabilityHours),
        details.ppClassEventId ? BigInt(details.ppClassEventId) : null,
        // Kiosk applicants are hourly roadies; a manager can change this at
        // approval, and only hourly hires are issued a roadie number.
        true,
      );
    },
    onSuccess: () => {
      // Keep the roadie's chosen language for the success screen; the
      // 10-second reset below returns the kiosk to English for the next person.
      resetForm();
      setPhase("success");
    },
  });

  const { reset: resetSubmit } = submit;

  /** Clear the collected answers and any submit error, keeping the language. */
  const resetForm = useCallback(() => {
    setPhase("welcome");
    setStep(0);
    setPhoto(null);
    setDetails(EMPTY_DETAILS);
    setContact(EMPTY_CONTACT);
    setAvailability(new Set());
    setAvailabilityHours([]);
    setSignature(null);
    setErrors({});
    resetSubmit();
  }, [resetSubmit]);

  /** Clear the answers, the submit error and the language for the next person. */
  const resetAll = useCallback(() => {
    resetForm();
    setLocale("en");
  }, [resetForm, setLocale]);

  // Auto-reset: the success screen clears after 10 seconds, and any step with
  // no input for 90 seconds returns the kiosk to the welcome screen.
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearIdleTimer = useCallback(() => {
    if (idleTimer.current !== null) {
      clearTimeout(idleTimer.current);
      idleTimer.current = null;
    }
  }, []);

  useEffect(() => {
    if (phase === "success") {
      const timer = setTimeout(resetAll, SUCCESS_RESET_MS);
      return () => clearTimeout(timer);
    }
    if (phase !== "form") return;

    const arm = () => {
      clearIdleTimer();
      idleTimer.current = setTimeout(() => {
        resetAll();
      }, IDLE_RESET_MS);
    };
    arm();
    const events: Array<keyof WindowEventMap> = [
      "pointerdown",
      "keydown",
      "input",
      "touchstart",
    ];
    for (const event of events) window.addEventListener(event, arm);
    return () => {
      clearIdleTimer();
      for (const event of events) window.removeEventListener(event, arm);
    };
  }, [phase, resetAll, clearIdleTimer]);

  const toggleSlot = (day: Weekday, shift: Shift) => {
    setAvailability((current) => {
      const next = new Set(current);
      const key = slotKey(day, shift);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const validateStep = (index: number): boolean => {
    const next: Record<string, string> = {};
    if (index === 0 && !photo) {
      next.photo = t("error.photoRequired");
    }
    if (index === 1) {
      if (!details.firstName.trim())
        next.firstName = t("error.firstNameRequired");
      if (!details.lastName.trim()) next.lastName = t("error.lastNameRequired");
      if (!details.positionAppliedFor.trim())
        next.positionAppliedFor = t("error.positionRequired");
      if ((ppClasses?.length ?? 0) > 0 && !details.ppClassEventId)
        next.ppClassEventId = t("error.ppClassRequired");
      if (details.shiftsWantedPerWeek.trim() !== "") {
        const shifts = Number.parseInt(details.shiftsWantedPerWeek, 10);
        if (Number.isNaN(shifts) || shifts < 0 || shifts > MAX_SHIFTS) {
          next.shiftsWantedPerWeek = t("error.shiftsRange");
        }
      }
    }
    if (index === 2) {
      if (!EMAIL_RE.test(contact.email.trim()))
        next.email = t("error.emailInvalid");
      if (contact.is18OrOlder === "") {
        next.is18OrOlder = t("error.age18Required");
      } else if (contact.is18OrOlder === "yes" && contact.is21OrOlder === "") {
        next.is21OrOlder = t("error.age21Required");
      }
    }
    if (index === 3 && availability.size === 0) {
      next.availability = t("error.availabilityRequired");
    }
    if (index === 4 && !signature) {
      next.signature = t("error.signatureRequired");
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    setStep((current) => Math.min(current + 1, STEP_KEYS.length - 1));
  };

  const goBack = () => {
    setErrors({});
    setStep((current) => Math.max(current - 1, 0));
  };

  const clearSignature = useCallback(() => setSignature(null), []);

  if (phase === "welcome") {
    return (
      <div data-ocid="kiosk.page">
        <KioskWelcomeScreen onStart={() => setPhase("form")} />
      </div>
    );
  }

  if (phase === "success") {
    return (
      <div data-ocid="kiosk.page">
        <KioskSuccess onReset={resetAll} />
      </div>
    );
  }

  const isLast = step === STEP_KEYS.length - 1;

  const chosenPpClass = details.ppClassEventId
    ? (ppClasses ?? []).find(
        (option) => String(option.id) === details.ppClassEventId,
      )
    : undefined;
  const chosenPpClassLabel = chosenPpClass
    ? formatPpClass(chosenPpClass, storeInfo?.timeZone)
    : undefined;

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6" data-ocid="kiosk.page">
      <KioskProgress
        steps={STEP_KEYS.map((key) => t(key))}
        current={step}
        label={t("progressLabel")}
      />

      <div className="rounded-lg border border-border bg-card p-5 shadow-subtle md:p-8">
        {step === 0 && (
          <KioskPhotoStep
            photo={photo}
            onCapture={setPhoto}
            onClear={() => setPhoto(null)}
            requiredError={errors.photo}
          />
        )}
        {step === 1 && (
          <KioskDetailsStep
            value={details}
            onChange={setDetails}
            errors={errors}
            ppClasses={ppClasses ?? []}
            timeZone={storeInfo?.timeZone}
          />
        )}
        {step === 2 && (
          <KioskContactStep
            value={contact}
            onChange={setContact}
            errors={errors}
          />
        )}
        {step === 3 && (
          <KioskAvailabilityStep
            selected={availability}
            onToggle={toggleSlot}
            hours={availabilityHours}
            onHoursChange={setAvailabilityHours}
            error={errors.availability}
          />
        )}
        {step === 4 && (
          <KioskSignatureStep
            hasSignature={!!signature}
            signature={signature}
            onSigned={setSignature}
            onClear={clearSignature}
            error={errors.signature}
          />
        )}
        {step === 5 && (
          <KioskReviewStep
            details={details}
            contact={contact}
            availability={availability}
            availabilityHours={availabilityHours}
            photo={photo?.cropped ?? null}
            hasSignature={!!signature}
            ppClassLabel={chosenPpClassLabel}
          />
        )}
      </div>

      {submit.isError && (
        <p
          role="alert"
          data-ocid="kiosk.submit.error_state"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {t("error.submit")}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          data-ocid="kiosk.back_button"
          onClick={step === 0 ? resetAll : goBack}
          disabled={submit.isPending}
          className="touch-target h-12 rounded-full px-6 font-display uppercase tracking-wider"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {step === 0 ? t("cancel") : t("back")}
        </Button>

        {isLast ? (
          <Button
            type="button"
            data-ocid="kiosk.submit_button"
            onClick={() => submit.mutate()}
            disabled={submit.isPending}
            className="touch-target h-12 rounded-full px-8 font-display uppercase tracking-wider"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            {submit.isPending ? t("submitting") : t("submit")}
          </Button>
        ) : (
          <Button
            type="button"
            data-ocid="kiosk.next_button"
            onClick={goNext}
            className="touch-target h-12 rounded-full px-8 font-display uppercase tracking-wider"
          >
            {t("next")}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Button>
        )}
      </div>
    </div>
  );
}
