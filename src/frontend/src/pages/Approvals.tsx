import {
  type ApprovalDecision,
  type CrewSummary,
  type DuplicateMatch,
  EventKind,
  type Position,
  type PpClassOption,
  type ScheduleEvent,
  type SignupId,
  type SignupSubmission,
  Weekday,
  createActor,
} from "@/backend";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { StatusBadge } from "@/components/StatusBadge";
import { RejectConfirmDialog } from "@/components/approvals/ApprovalConfirmDialog";
import { ManagerSignaturePad } from "@/components/approvals/ManagerSignaturePad";
import { PendingApprovalList } from "@/components/approvals/PendingApprovalList";
import {
  DEFAULT_TIME_ZONE,
  calendarInTimeZone,
} from "@/components/approvals/timeZone";
import { PhotoCropDialog } from "@/components/roadie/PhotoCropDialog";
import { RoadiePhoto } from "@/components/roadie/RoadiePhoto";
import { SignupAnswersForm } from "@/components/roadie/SignupAnswersForm";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  canAdmin,
  canApproveSignups,
  canEditAnswers,
  canLeaderTalks,
  useAccessState,
} from "@/hooks/useAccess";
import { useI18n } from "@/hooks/useI18n";
import {
  useAllPpClasses,
  useApproveSignup,
  useCrewSummaries,
  usePendingSignups,
  usePendingUsers,
  usePositions,
  usePpClassOptions,
  useRejectSignup,
  useSchedule,
  useSignupDuplicates,
  useSignupThumbnail,
  useStoreInfo,
  useUpdatePendingSignup,
} from "@/hooks/useQueries";
import {
  AVAILABILITY_DAY_ORDER,
  availabilityDaySummary,
  hoursForDay,
  shiftsForDay,
} from "@/lib/availabilityHours";
import { dateToDateOnly, formatTimestamp, refToDataUrl } from "@/lib/format";
import {
  formatPpClass,
  formatPpClassWithPast,
  ppClassSeatsLabel,
} from "@/lib/ppClass";
import { cn } from "@/lib/utils";
import { useActor } from "@caffeineai/core-infrastructure";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  Camera,
  Check,
  Pencil,
  UserCheck,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

/**
 * A pending kiosk sign-up's full record, read by sign-up id. The list query
 * redacts photo bytes, so the card reads the full record with `getSignup(id)`
 * when the crop tool needs the sign-up's original photo. React Query caches the
 * result under the sign-up id.
 */
function useSignup(id: SignupId | undefined) {
  const { actor, isFetching } = useActor(createActor);
  return useQuery({
    queryKey: ["signup", id?.toString()],
    queryFn: async () => {
      if (!actor || id === undefined) return null;
      return actor.getSignup(id);
    },
    enabled: !!actor && !isFetching && id !== undefined,
  });
}

/** The applicant's initials for the no-photo placeholder, at most two letters. */
function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * A pending sign-up's photo, read by sign-up id and shown at the top of the
 * card. The stored 320×320 thumbnail wins; when none was captured, a demo
 * sign-up's demo-only photo URL is shown; otherwise the applicant's initials in
 * navy on cream. Demo URLs never touch real records.
 */
function SignupPhoto({
  id,
  name,
  demoPhotoUrl,
  className,
  ocid,
}: {
  id: SignupId;
  name: string;
  /** A demo-only photo URL, used only when no kiosk photo was stored. */
  demoPhotoUrl?: string;
  className?: string;
  ocid?: string;
}) {
  const { data: thumbnail } = useSignupThumbnail(id);
  const storedSrc = useMemo(() => refToDataUrl(thumbnail), [thumbnail]);
  const src = storedSrc ?? demoPhotoUrl ?? null;

  return (
    <span
      data-ocid={ocid}
      className={cn(
        "flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border-2 border-primary bg-[#F5F3EE]",
        className,
      )}
    >
      {src ? (
        <img
          src={src}
          alt={name}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span
          className="font-display text-2xl font-bold uppercase tracking-wide text-[#14284B]"
          aria-hidden="true"
        >
          {initialsOf(name)}
        </span>
      )}
    </span>
  );
}

/** The orientation sessions that have not yet passed, soonest first. */
function upcomingOrientations(schedule: ScheduleEvent[]): ScheduleEvent[] {
  const now = Date.now();
  return schedule
    .filter((event) => event.kind === EventKind.orientation)
    .filter((event) => Number(event.start / 1_000_000n) >= now)
    .sort((a, b) => Number(a.start - b.start));
}

/**
 * The default orientation session: the next upcoming session, soonest first.
 * Sessions are already filtered to the future and sorted, so the first one is
 * the next session regardless of the applicant's house.
 */
function defaultOrientationId(sessions: ScheduleEvent[]): string {
  const next = sessions[0];
  return next ? next.id.toString() : "";
}

/**
 * Whether the applicant's stored age answers meet a position's minimum age.
 * A minimum of 21 needs the 21-or-older answer to be Yes, a minimum of 18 needs
 * the 18-or-older answer to be Yes, and a minimum of 16 (or lower) accepts
 * anyone.
 */
function meetsMinimumAge(
  minimumAge: bigint,
  is18OrOlder: boolean,
  is21OrOlder: boolean,
): boolean {
  if (minimumAge >= 21n) return is21OrOlder;
  if (minimumAge >= 18n) return is18OrOlder;
  return true;
}

/**
 * Radix Select forbids an empty-string item value, so "No crew" uses this
 * sentinel and is mapped back to an empty selection on change and submit.
 */
const NO_CREW = "__none__";

/**
 * Radix Select forbids an empty-string item value, so "No class" uses this
 * sentinel and is mapped back to an empty P&P class selection on change.
 */
const NO_PP_CLASS = "__no_pp_class__";

/**
 * Normalize a position name for matching: trim surrounding whitespace, lower
 * case, and drop a single trailing "s" so "Cashiers" matches "Cashier".
 */
function normalizePositionName(name: string): string {
  const trimmed = name.trim().toLowerCase();
  return trimmed.endsWith("s") ? trimmed.slice(0, -1) : trimmed;
}

/**
 * The position whose name matches the applicant's Position applied for,
 * ignoring case, surrounding whitespace and a single trailing "s" on either
 * side. Returns undefined when there is no applied-for value or no match.
 */
function matchAppliedPosition(
  appliedFor: string | undefined,
  positions: Position[],
): Position | undefined {
  if (!appliedFor) return undefined;
  const target = normalizePositionName(appliedFor);
  if (!target) return undefined;
  return positions.find(
    (position) => normalizePositionName(position.name) === target,
  );
}

/** The copy key describing what a duplicate matched on. */
function matchFieldKey(matchedOn: string): string {
  if (matchedOn === "both") return "approvals.signup.duplicates.match.both";
  if (matchedOn === "email") return "approvals.signup.duplicates.match.email";
  return "approvals.signup.duplicates.match.phone";
}

/** A compact list of duplicate matches found against all cards. */
function DuplicateList({ matches }: { matches: DuplicateMatch[] }) {
  const { t } = useI18n();
  if (matches.length === 0) {
    return (
      <p
        data-ocid="approvals.signup.duplicates.none"
        className="flex items-center gap-2 text-sm text-muted-foreground"
      >
        <Check className="h-4 w-4 text-accent" aria-hidden="true" />
        {t("approvals.signup.duplicates.none")}
      </p>
    );
  }
  return (
    <div
      data-ocid="approvals.signup.duplicates.list"
      className="rounded-md border border-destructive/30 bg-destructive/5 p-3"
    >
      <p className="flex items-center gap-2 font-display text-xs font-semibold uppercase tracking-widest text-destructive">
        <AlertTriangle className="h-4 w-4" aria-hidden="true" />
        {t("approvals.signup.duplicates.title")}
      </p>
      <ul className="mt-2 space-y-1 text-sm text-foreground">
        {matches.map((match) => (
          <li key={`${match.roadieId}-${match.matchedOn}`}>
            <Link
              to="/roster/$roadieId"
              params={{ roadieId: match.roadieId.toString() }}
              data-ocid="approvals.signup.duplicates.link"
              className="inline-flex min-h-[44px] flex-wrap items-center gap-x-1.5 rounded-sm text-foreground underline decoration-dotted underline-offset-4 transition-smooth hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RoadiePhoto
                id={match.roadieId}
                name={match.name}
                demoPhotoUrl={match.demoPhotoUrl}
                ocid="approvals.signup.duplicates.photo"
                className="h-9 w-9 border"
                iconClassName="h-4 w-4"
                fallback={
                  <span
                    className="font-display text-xs font-bold uppercase tracking-wide text-[#14284B]"
                    aria-hidden="true"
                  >
                    {initialsOf(match.name)}
                  </span>
                }
              />
              <span>
                {t("approvals.signup.duplicates.row", {
                  name: match.name,
                  position: match.mainPositionName,
                  field: t(matchFieldKey(match.matchedOn)),
                })}
              </span>
              {match.archived && (
                <span className="text-xs text-muted-foreground">
                  {t("roster.archived")}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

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

/**
 * Each day's availability beside the AM/PM dots, e.g. "Wed: AM, PM · 10:00 AM
 * to 1:00 AM", and "Times not given" for a day with no times. Days with no
 * shifts and no times are omitted.
 */
function AvailabilityLines({ signup }: { signup: SignupSubmission }) {
  const { t } = useI18n();
  const lines = AVAILABILITY_DAY_ORDER.map((day) =>
    availabilityDaySummary(
      day,
      t(DAY_LABEL_KEYS[day]),
      shiftsForDay(signup.contactSet.availability, day),
      hoursForDay(signup.contactSet.availabilityHours, day),
      t,
    ),
  ).filter((line): line is string => line !== null);

  if (lines.length === 0) {
    return (
      <p
        data-ocid="approvals.signup.availability.none"
        className="text-sm text-muted-foreground"
      >
        {t("availability.summary.timesNotGiven")}
      </p>
    );
  }

  return (
    <ul
      data-ocid="approvals.signup.availability.list"
      className="space-y-1 text-sm text-foreground"
    >
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

/**
 * One pending kiosk submission under review: duplicate check, position, crew,
 * orientation session, start date, and the manager's drawn signature.
 */
function PendingSignupCard({
  signup,
  positions,
  crews,
  sessions,
  ppClassOptions,
  allPpClasses,
  timeZone,
  canApprove,
  canEdit,
}: {
  signup: SignupSubmission;
  positions: Position[];
  crews: CrewSummary[];
  sessions: ScheduleEvent[];
  ppClassOptions: PpClassOption[];
  allPpClasses: PpClassOption[];
  timeZone: string;
  canApprove: boolean;
  canEdit: boolean;
}) {
  const { t } = useI18n();
  const { data: duplicates, isLoading: duplicatesLoading } =
    useSignupDuplicates(signup.id);
  const approve = useApproveSignup();
  const reject = useRejectSignup();
  const updateSignup = useUpdatePendingSignup();
  const queryClient = useQueryClient();
  // The list query redacts photo bytes, so the crop tool reads the full record
  // to start from the sign-up's original photo.
  const { data: fullSignup, refetch: loadSignup } = useSignup(signup.id);

  const [editing, setEditing] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState(false);

  const [mainPositionId, setMainPositionId] = useState("");
  const [secondPositionId, setSecondPositionId] = useState("");
  // The Crew choice starts at "No crew" and changes only when the approver
  // picks a crew; nothing assigns a crew to a roadie on its own.
  const [crewId, setCrewId] = useState("");
  const [orientationId, setOrientationId] = useState("");
  const [ppClassId, setPpClassId] = useState("");
  const [startDate, setStartDate] = useState("");
  const [startDateTouched, setStartDateTouched] = useState(false);
  // Whether the person being approved is an hourly roadie. Only an hourly hire
  // is issued a roadie number, so this choice is sent with the approval.
  const [isHourly, setIsHourly] = useState(true);
  const [signature, setSignature] = useState<Uint8Array | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [rejectOpen, setRejectOpen] = useState(false);

  // Prefill Main position from the applicant's Position applied for once the
  // positions load, matching case-insensitively, trimming whitespace and
  // ignoring a single trailing "s". Runs only on first load so a later
  // positions refetch never overwrites the manager's own selection.
  const mainPrefilled = useRef(false);
  useEffect(() => {
    if (mainPrefilled.current) return;
    const match = matchAppliedPosition(
      signup.profile.positionAppliedFor,
      positions,
    );
    if (!match) return;
    mainPrefilled.current = true;
    setMainPositionId(match.id.toString());
  }, [signup.profile.positionAppliedFor, positions]);

  const mainPosition = positions.find(
    (position) => position.id.toString() === mainPositionId,
  );
  const secondPosition = positions.find(
    (position) => position.id.toString() === secondPositionId,
  );
  const suggestedOrientation = defaultOrientationId(sessions);

  // The session the manager is currently working with: their explicit choice,
  // or the suggested next session when they have not picked one.
  const selectedOrientationId = orientationId || suggestedOrientation;

  // The P&P class the applicant picked at sign-up, resolved against every class
  // so the card can show it formatted in store time even after its date passes.
  const pickedPpClass = useMemo(() => {
    const pickedId = signup.ppClassEventId;
    if (pickedId === undefined) return undefined;
    return allPpClasses.find(
      (option) => option.id.toString() === pickedId.toString(),
    );
  }, [allPpClasses, signup.ppClassEventId]);

  // The class the manager is working with: their explicit choice, or the
  // applicant's pick when they have not changed it.
  const selectedPpClassId =
    ppClassId || (pickedPpClass ? pickedPpClass.id.toString() : "");

  // Prefill Start date with the selected session's store-local calendar date,
  // and keep it in step when the manager switches sessions — unless they have
  // edited Start date by hand, in which case their value is never overwritten.
  useEffect(() => {
    if (startDateTouched) return;
    const session = sessions.find(
      (event) => event.id.toString() === selectedOrientationId,
    );
    if (!session) return;
    const { year, month, day } = calendarInTimeZone(
      new Date(Number(session.start / 1_000_000n)),
      timeZone,
    );
    const next = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    setStartDate(next);
  }, [startDateTouched, selectedOrientationId, sessions, timeZone]);

  const isMinor = !signup.contactSet.is18OrOlder;

  const ageBlocked = useMemo(() => {
    const { is18OrOlder, is21OrOlder } = signup.contactSet;
    const mainTooYoung =
      !!mainPosition &&
      !meetsMinimumAge(mainPosition.minimumAge, is18OrOlder, is21OrOlder);
    const secondTooYoung =
      !!secondPosition &&
      !meetsMinimumAge(secondPosition.minimumAge, is18OrOlder, is21OrOlder);
    return mainTooYoung || secondTooYoung;
  }, [signup.contactSet, mainPosition, secondPosition]);

  const submit = () => {
    if (!mainPositionId) {
      setError(t("approvals.signup.main.required"));
      return;
    }
    if (ageBlocked) {
      setError(t("approvals.signup.minor.blocked"));
      return;
    }
    if (!signature || signature.length === 0) {
      setError(t("approvals.signup.signature.required"));
      return;
    }
    setError(null);
    const chosenOrientation = orientationId || suggestedOrientation;
    const decision: ApprovalDecision = {
      mainPositionId: BigInt(mainPositionId),
      secondPositionId: secondPositionId ? BigInt(secondPositionId) : undefined,
      crewId: crewId ? BigInt(crewId) : undefined,
      orientationEventId: chosenOrientation
        ? BigInt(chosenOrientation)
        : undefined,
      ppClassEventId: selectedPpClassId ? BigInt(selectedPpClassId) : undefined,
      startDate: startDate
        ? dateToDateOnly(new Date(`${startDate}T00:00:00Z`))
        : undefined,
      isHourly,
    };
    approve.mutate(
      {
        id: signup.id,
        decision,
        signature,
      },
      {
        onSuccess: () => {
          setMainPositionId("");
          setSecondPositionId("");
          setCrewId("");
          setOrientationId("");
          setPpClassId("");
          setStartDate("");
          setStartDateTouched(false);
          setIsHourly(true);
          setSignature(null);
        },
        onError: () => setError(t("approvals.signup.approve.error")),
      },
    );
  };

  const confirmReject = () => {
    reject.mutate(signup.id, {
      onSuccess: () => setRejectOpen(false),
      onError: () => {
        setRejectOpen(false);
        setError(t("approvals.signup.approve.error"));
      },
    });
  };

  const saveAnswers = (
    profile: SignupSubmission["profile"],
    contactSet: SignupSubmission["contactSet"],
  ) => {
    setEditError(null);
    updateSignup.mutate(
      { id: signup.id, profile, contactSet, photo: null },
      {
        onSuccess: () => setEditing(false),
        onError: () => setEditError(t("roadie.answers.error")),
      },
    );
  };

  // Open the crop tool from the sign-up's original photo when one exists, so a
  // re-crop starts from the uncropped capture rather than the cropped result.
  // The list query redacts photo bytes, so the full record is read here.
  const openPhoto = async () => {
    setPhotoError(false);
    const record = fullSignup ?? (await loadSignup()).data ?? null;
    const original = record?.photoOriginal ?? record?.photo;
    if (original) {
      const dataUrl = refToDataUrl(original);
      if (dataUrl) {
        try {
          const response = await fetch(dataUrl);
          const blob = await response.blob();
          setPhotoFile(
            new File([blob], "signup-photo.jpg", { type: blob.type }),
          );
        } catch {
          setPhotoFile(null);
        }
      } else {
        setPhotoFile(null);
      }
    } else {
      setPhotoFile(null);
    }
    setPhotoOpen(true);
  };

  const savePhoto = async (photo: Uint8Array) => {
    setPhotoSaving(true);
    setPhotoError(false);
    try {
      // The update hook makes a fresh 320×320 thumbnail from the new crop and
      // saves it with the photo.
      await updateSignup.mutateAsync({
        id: signup.id,
        profile: signup.profile,
        contactSet: signup.contactSet,
        photo,
      });
      // The thumbnail read is cached, so refresh it (and the full record) so
      // the card shows the new thumbnail right away.
      void queryClient.invalidateQueries({ queryKey: ["signupThumbnail"] });
      void queryClient.invalidateQueries({ queryKey: ["signup"] });
      setPhotoOpen(false);
    } catch {
      setPhotoError(true);
    } finally {
      setPhotoSaving(false);
    }
  };

  const name = signup.profile.preferredName || signup.profile.name;
  const key = signup.id.toString();

  return (
    <li
      data-ocid="approvals.signup.item"
      className="rounded-lg border border-border bg-card p-4 shadow-subtle"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex flex-col items-center gap-1.5">
          <SignupPhoto
            id={signup.id}
            name={name}
            demoPhotoUrl={signup.demoPhotoUrl}
            ocid="approvals.signup.photo"
          />
          {signup.photoMissing && (
            <span
              data-ocid="approvals.signup.photo_missing_label"
              className="max-w-24 text-center font-display text-[10px] font-semibold uppercase tracking-wider text-destructive"
            >
              {t("approvals.signup.photoMissing")}
            </span>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="font-display text-sm font-semibold uppercase tracking-wide">
              {name}
            </p>
            <p className="text-xs text-muted-foreground">
              {t("approvals.signup.submittedAt")}:{" "}
              {formatTimestamp(signup.submittedAt, timeZone)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {signup.photoMissing && (
              <StatusBadge
                tone="danger"
                ocid="approvals.signup.photo_missing_badge"
              >
                {t("approvals.signup.photoMissing")}
              </StatusBadge>
            )}
            {isMinor && (
              <StatusBadge tone="pending" ocid="approvals.signup.minor_badge">
                {t("roadie.minor")}
              </StatusBadge>
            )}
            <StatusBadge tone="muted">
              {t("approvals.signup.pending")}
            </StatusBadge>
          </div>
        </div>
      </div>

      <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("roadie.answers.field.is18OrOlder")}
          </dt>
          <dd data-ocid="approvals.signup.is18OrOlder">
            {signup.contactSet.is18OrOlder
              ? t("roadie.answers.field.yes")
              : t("roadie.answers.field.no")}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("roadie.answers.field.is21OrOlder")}
          </dt>
          <dd data-ocid="approvals.signup.is21OrOlder">
            {signup.contactSet.is21OrOlder
              ? t("roadie.answers.field.yes")
              : t("roadie.answers.field.no")}
          </dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("roadie.field.email")}
          </dt>
          <dd className="break-all">{signup.contactSet.email}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("roadie.field.positionAppliedFor")}
          </dt>
          <dd>{signup.profile.positionAppliedFor || t("roadie.field.none")}</dd>
        </div>
        <div>
          <dt className="text-xs uppercase tracking-wide text-muted-foreground">
            {t("approvals.signup.ppClass.label")}
          </dt>
          <dd data-ocid="approvals.signup.ppClass.picked">
            {pickedPpClass
              ? formatPpClassWithPast(
                  pickedPpClass,
                  timeZone,
                  t("roadie.ppClass.past"),
                )
              : t("approvals.signup.ppClass.notPicked")}
          </dd>
        </div>
      </dl>

      <div className="mt-4 space-y-2" data-ocid="approvals.signup.availability">
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {t("roadie.field.availability")}
        </p>
        <AvailabilityLines signup={signup} />
      </div>

      {canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            className="touch-target"
            data-ocid="approvals.signup.edit_button"
            onClick={() => {
              setEditError(null);
              setEditing((current) => !current);
            }}
          >
            <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("roadie.answers.edit")}
          </Button>
          <Button
            type="button"
            variant={signup.photoMissing ? "default" : "outline"}
            className="touch-target"
            data-ocid="approvals.signup.adjust_photo_button"
            onClick={() => void openPhoto()}
          >
            <Camera className="mr-2 h-4 w-4" aria-hidden="true" />
            {signup.photoMissing
              ? t("approvals.signup.addPhoto")
              : t("roadie.answers.photo")}
          </Button>
        </div>
      )}

      {signup.photoMissing && (
        <p
          data-ocid="approvals.signup.photo_missing_hint"
          className="mt-3 flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0"
            aria-hidden="true"
          />
          <span>{t("approvals.signup.photoMissing.hint")}</span>
        </p>
      )}

      {canEdit && editing && (
        <div className="mt-4 rounded-lg border border-border bg-muted/30 p-4">
          <SignupAnswersForm
            profile={signup.profile}
            contactSet={signup.contactSet}
            saving={updateSignup.isPending}
            error={editError}
            onSave={saveAnswers}
            onCancel={() => setEditing(false)}
            ocidPrefix="approvals.signup.answers"
          />
        </div>
      )}

      <div className="mt-4">
        {duplicatesLoading ? (
          <p className="text-sm text-muted-foreground">
            {t("approvals.signup.duplicates.loading")}
          </p>
        ) : (
          <DuplicateList matches={duplicates ?? []} />
        )}
      </div>

      {canApprove && (
        <>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor={`main-${key}`}>
                {t("approvals.signup.main.label")}
              </Label>
              <Select value={mainPositionId} onValueChange={setMainPositionId}>
                <SelectTrigger
                  id={`main-${key}`}
                  data-ocid="approvals.signup.main.select"
                  className="touch-target w-full"
                >
                  <SelectValue
                    placeholder={t("approvals.signup.main.placeholder")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {positions.map((position) => (
                    <SelectItem
                      key={position.id.toString()}
                      value={position.id.toString()}
                    >
                      {position.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`second-${key}`}>
                {t("approvals.signup.second.label")}
              </Label>
              <Select
                value={secondPositionId}
                onValueChange={setSecondPositionId}
              >
                <SelectTrigger
                  id={`second-${key}`}
                  data-ocid="approvals.signup.second.select"
                  className="touch-target w-full"
                >
                  <SelectValue
                    placeholder={t("approvals.signup.second.none")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {positions
                    .filter(
                      (position) => position.id.toString() !== mainPositionId,
                    )
                    .map((position) => (
                      <SelectItem
                        key={position.id.toString()}
                        value={position.id.toString()}
                      >
                        {position.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`crew-${key}`}>
                {t("approvals.signup.crew.label")}
              </Label>
              <Select
                value={crewId || NO_CREW}
                onValueChange={(value) =>
                  setCrewId(value === NO_CREW ? "" : value)
                }
              >
                <SelectTrigger
                  id={`crew-${key}`}
                  data-ocid="approvals.signup.crew.select"
                  className="touch-target w-full"
                >
                  <SelectValue placeholder={t("approvals.signup.crew.none")} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_CREW}>
                    {t("approvals.signup.crew.none")}
                  </SelectItem>
                  {crews.map((crew) => (
                    <SelectItem
                      key={crew.id.toString()}
                      value={crew.id.toString()}
                    >
                      {crew.name} ·{" "}
                      {crew.roadieCount === 1n
                        ? t("approvals.signup.crew.roadies.one")
                        : t("approvals.signup.crew.roadies", {
                            count: crew.roadieCount.toString(),
                          })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`orientation-${key}`}>
                {t("approvals.signup.orientation.label")}
              </Label>
              <Select
                value={orientationId || suggestedOrientation}
                onValueChange={setOrientationId}
              >
                <SelectTrigger
                  id={`orientation-${key}`}
                  data-ocid="approvals.signup.orientation.select"
                  className="touch-target w-full"
                >
                  <SelectValue
                    placeholder={t("approvals.signup.orientation.placeholder")}
                  />
                </SelectTrigger>
                <SelectContent>
                  {sessions.map((session) => (
                    <SelectItem
                      key={session.id.toString()}
                      value={session.id.toString()}
                    >
                      {session.name} ·{" "}
                      {formatTimestamp(session.start, timeZone)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t("approvals.signup.orientation.hint")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`ppclass-${key}`}>
                {t("approvals.signup.ppClass.label")}
              </Label>
              <Select
                value={selectedPpClassId || NO_PP_CLASS}
                onValueChange={(value) =>
                  setPpClassId(value === NO_PP_CLASS ? "" : value)
                }
              >
                <SelectTrigger
                  id={`ppclass-${key}`}
                  data-ocid="approvals.signup.ppClass.select"
                  className="touch-target w-full"
                >
                  <SelectValue
                    placeholder={t("approvals.signup.ppClass.placeholder")}
                  />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_PP_CLASS}>
                    {t("approvals.signup.ppClass.none")}
                  </SelectItem>
                  {ppClassOptions.map((option) => (
                    <SelectItem
                      key={option.id.toString()}
                      value={option.id.toString()}
                    >
                      {formatPpClass(option, timeZone)} ·{" "}
                      {ppClassSeatsLabel(option)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t("approvals.signup.ppClass.hint")}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`start-${key}`}>
                {t("approvals.signup.start.label")}
              </Label>
              <Input
                id={`start-${key}`}
                type="date"
                value={startDate}
                onChange={(event) => {
                  setStartDateTouched(true);
                  setStartDate(event.target.value);
                }}
                data-ocid="approvals.signup.start.input"
                className="touch-target"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor={`hourly-${key}`}>
                {t("approvals.signup.hourly.label")}
              </Label>
              <Select
                value={isHourly ? "hourly" : "not-hourly"}
                onValueChange={(value) => setIsHourly(value === "hourly")}
              >
                <SelectTrigger
                  id={`hourly-${key}`}
                  data-ocid="approvals.signup.hourly.select"
                  className="touch-target w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="hourly">
                    {t("approvals.signup.hourly.yes")}
                  </SelectItem>
                  <SelectItem value="not-hourly">
                    {t("approvals.signup.hourly.no")}
                  </SelectItem>
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {t("approvals.signup.hourly.hint")}
              </p>
            </div>
          </div>

          <div className="mt-4">
            <ManagerSignaturePad value={signature} onChange={setSignature} />
          </div>

          {ageBlocked && (
            <p
              role="alert"
              data-ocid="approvals.signup.minor.error"
              className="mt-3 text-sm text-destructive"
            >
              {t("approvals.signup.minor.blocked")}
            </p>
          )}

          {error && (
            <p
              role="alert"
              data-ocid="approvals.signup.error_state"
              className="mt-3 text-sm text-destructive"
            >
              {error}
            </p>
          )}

          <div className="mt-4 flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              className="touch-target"
              data-ocid="approvals.signup.reject_button"
              disabled={reject.isPending || approve.isPending}
              onClick={() => setRejectOpen(true)}
            >
              <X className="mr-2 h-4 w-4" aria-hidden="true" />
              {t("approvals.action.reject")}
            </Button>
            <Button
              type="button"
              className="touch-target"
              data-ocid="approvals.signup.approve_button"
              disabled={approve.isPending || ageBlocked}
              onClick={submit}
            >
              <UserCheck className="mr-2 h-4 w-4" aria-hidden="true" />
              {t("approvals.signup.action.approve")}
            </Button>
          </div>
        </>
      )}

      <RejectConfirmDialog
        open={rejectOpen}
        pending={reject.isPending}
        onOpenChange={setRejectOpen}
        onConfirm={confirmReject}
      />

      {canEdit && (
        <PhotoCropDialog
          open={photoOpen}
          onOpenChange={setPhotoOpen}
          initialFile={photoFile}
          onSaved={(photo) => void savePhoto(photo)}
          saving={photoSaving}
          error={photoError}
        />
      )}
    </li>
  );
}

/** The pending kiosk submissions queue with its loading, error, and empty states. */
function PendingSignupList({
  signups,
  positions,
  crews,
  sessions,
  ppClassOptions,
  allPpClasses,
  timeZone,
  canApprove,
  canEdit,
  isLoading,
  isError,
  onRetry,
}: {
  signups: SignupSubmission[] | undefined;
  positions: Position[];
  crews: CrewSummary[];
  sessions: ScheduleEvent[];
  ppClassOptions: PpClassOption[];
  allPpClasses: PpClassOption[];
  timeZone: string;
  canApprove: boolean;
  canEdit: boolean;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
}) {
  const { t } = useI18n();

  if (isLoading) {
    return <LoadingState label={t("approvals.signup.loading")} />;
  }

  if (isError) {
    return (
      <ErrorState message={t("approvals.signup.error")} onRetry={onRetry} />
    );
  }

  if ((signups?.length ?? 0) === 0) {
    return <EmptyState title={t("approvals.signup.empty")} />;
  }

  return (
    <ul className="space-y-4" data-ocid="approvals.signup.list">
      {signups?.map((signup) => (
        <PendingSignupCard
          key={signup.id.toString()}
          signup={signup}
          positions={positions}
          crews={crews}
          sessions={sessions}
          ppClassOptions={ppClassOptions}
          allPpClasses={allPpClasses}
          timeZone={timeZone}
          canApprove={canApprove}
          canEdit={canEdit}
        />
      ))}
    </ul>
  );
}

/**
 * Approve new hires. Admins review each pending sign-in, assign a role and
 * optional trainer stations, access end date, and linked roadie card. Store
 * Managers review pending kiosk submissions, run the duplicate check, assign
 * position, crew, orientation and start date, then sign to create the card.
 * The pending sign-in (access) section is visible only to admins.
 */
export default function ApprovalsPage() {
  const { t } = useI18n();
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const isAdmin = canAdmin(role);
  // Approve and reject are writes: Leadership reads the queue but never decides
  // a sign-up, so the decision form and its buttons stay behind this gate.
  const canApprove = canApproveSignups(role);
  // Edit answers and Adjust photo are Managing-Partner-only writes.
  const canEdit = canEditAnswers(role);

  const { data: storeInfo } = useStoreInfo();
  const timeZone = storeInfo?.timeZone || DEFAULT_TIME_ZONE;

  const {
    data: pending,
    isLoading,
    isError,
    refetch,
  } = usePendingUsers(isAdmin);
  const {
    data: signups,
    isLoading: signupsLoading,
    isError: signupsError,
    refetch: refetchSignups,
  } = usePendingSignups();
  const { data: positions } = usePositions();
  const { data: crews } = useCrewSummaries();
  const { data: schedule } = useSchedule();
  const { data: ppClassOptions } = usePpClassOptions();
  // Every P&P class, past and upcoming, so a picked class stays visible after
  // its date passes. Readable by the same roles as leader talks.
  const { data: allPpClasses } = useAllPpClasses(canLeaderTalks(role));

  const sessions = useMemo(
    () => upcomingOrientations(schedule ?? []),
    [schedule],
  );

  return (
    <div className="space-y-8" data-ocid="approvals.page">
      <PageHeader
        title={t("approvals.title")}
        subtitle={t("approvals.subtitle")}
      />

      <section className="space-y-4" data-ocid="approvals.signups.section">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide">
          {t("approvals.signup.section")}
        </h2>
        <PendingSignupList
          signups={signups}
          positions={positions ?? []}
          crews={crews ?? []}
          sessions={sessions}
          ppClassOptions={ppClassOptions ?? []}
          allPpClasses={allPpClasses ?? []}
          timeZone={timeZone}
          canApprove={canApprove}
          canEdit={canEdit}
          isLoading={signupsLoading}
          isError={signupsError}
          onRetry={() => void refetchSignups()}
        />
      </section>

      {isAdmin && (
        <section className="space-y-4" data-ocid="approvals.users.section">
          <h2 className="font-display text-lg font-semibold uppercase tracking-wide">
            {t("approvals.users.section")}
          </h2>
          <PendingApprovalList
            pending={pending}
            isLoading={isLoading}
            isError={isError}
            onRetry={() => void refetch()}
          />
        </section>
      )}
    </div>
  );
}
