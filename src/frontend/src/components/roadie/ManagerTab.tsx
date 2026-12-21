import {
  type ChecklistItem,
  type ContactSet,
  type DateOnly,
  PaySetup,
  type Roadie,
  type RoadieId,
} from "@/backend";
import { EmptyState, LoadingState } from "@/components/States";
import { StatusBadge } from "@/components/StatusBadge";
import { hatSizeLabel } from "@/components/kiosk/copy";
import { EditRoadieAnswersDialog } from "@/components/roadie/EditRoadieAnswersDialog";
import { OrientationSessionControl } from "@/components/roadie/OrientationSessionControl";
import { PhotoCropDialog } from "@/components/roadie/PhotoCropDialog";
import { PpClassControl } from "@/components/roadie/PpClassControl";
import {
  HAT_SIZES,
  SHIFTS,
  SHIRT_SIZES,
  WEEKDAYS,
} from "@/components/roadie/constants";
import {
  type ChangeLogRow,
  changeLogActionKey,
  collapseChangeLog,
  parsePaperworkDetail,
  useChecklists,
  useContactSet,
  useResignAvailability,
  useRoadieChangeLog,
  useUpdateContactSet,
  useUpdateRoadieDetails,
} from "@/components/roadie/useRoadieActions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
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
  canEditAnswers,
  canEditRoadie,
  canSetNeedsContact,
  useAccessState,
} from "@/hooks/useAccess";
import { useI18n } from "@/hooks/useI18n";
import {
  useOrientationCheckoff,
  usePositions,
  useSetNeedsContact,
  useSetPaperworkItemDate,
  useSetPaperworkItems,
  useSetPaperworkPaidDate,
  useSetPaySetup,
  useSetRoadieHourly,
  useSetRoadiePhoto,
} from "@/hooks/useQueries";
import { formatAvailabilityTime, hoursForDay } from "@/lib/availabilityHours";
import {
  dateOnlyToInputValue,
  formatDateOnly,
  formatTimestamp,
  inputValueToDateOnly,
  refToDataUrl,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { Camera, Check, Eraser, PenLine, Pencil } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

/** The longest Needs contact reason the backend accepts. */
const NEEDS_CONTACT_REASON_MAX = 200;

/**
 * Turn stored photo bytes into a `File` so the crop dialog can open on the
 * roadie's original photo instead of the already-cropped one.
 */
function refToFile(ref: Uint8Array | undefined): File | null {
  if (!ref || ref.length === 0) return null;
  const buffer = ref.buffer.slice(
    ref.byteOffset,
    ref.byteOffset + ref.byteLength,
  ) as ArrayBuffer;
  return new File([buffer], "photo-original.jpg", { type: "image/jpeg" });
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
        {label}
      </dt>
      <dd className="mt-0.5 break-words text-sm text-foreground">{value}</dd>
    </div>
  );
}

function Section({
  title,
  children,
  ocid,
}: {
  title: string;
  children: React.ReactNode;
  ocid: string;
}) {
  return (
    <section
      data-ocid={ocid}
      className="rounded-lg border border-border bg-card p-5 shadow-subtle"
    >
      <h2 className="mb-4 font-display text-lg font-bold uppercase tracking-wide">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The editable contact fields the editor owns. */
type ContactField = "email" | "is18OrOlder" | "is21OrOlder";

/**
 * Contact-set editor: email and the two age answers. On save it merges only the
 * fields the manager actually edited into the latest contact set, so a
 * signature drawn elsewhere (for example a re-sign) is never overwritten.
 */
function ContactEditor({
  id,
  contactSet,
}: {
  id: RoadieId;
  contactSet: ContactSet;
}) {
  const { t } = useI18n();
  const update = useUpdateContactSet();
  const [draft, setDraft] = useState<{
    email: string;
    is18OrOlder: boolean;
    is21OrOlder: boolean;
  }>({
    email: contactSet.email,
    is18OrOlder: contactSet.is18OrOlder,
    is21OrOlder: contactSet.is21OrOlder,
  });
  const [edited, setEdited] = useState<Set<ContactField>>(new Set());

  const markEdited = (key: ContactField) => {
    setEdited((current) => {
      if (current.has(key)) return current;
      const next = new Set(current);
      next.add(key);
      return next;
    });
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        // Merge only the edited fields into the latest contact set so a
        // re-sign (managerSignature) or any other field is preserved.
        const merged: ContactSet = { ...contactSet };
        for (const key of edited) {
          if (key === "email") merged.email = draft.email;
          if (key === "is18OrOlder") merged.is18OrOlder = draft.is18OrOlder;
          if (key === "is21OrOlder") merged.is21OrOlder = draft.is21OrOlder;
        }
        update.mutate(
          { id, contactSet: merged },
          {
            onSuccess: () => {
              setEdited(new Set());
            },
          },
        );
      }}
    >
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="contact-email">{t("roadie.field.email")}</Label>
          <Input
            id="contact-email"
            type="email"
            value={draft.email}
            onChange={(event) => {
              setDraft((current) => ({
                ...current,
                email: event.target.value,
              }));
              markEdited("email");
            }}
            data-ocid="roadie.contact.email_input"
            className="touch-target"
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-age-18">
            {t("roadie.answers.field.is18OrOlder")}
          </Label>
          <Select
            value={draft.is18OrOlder ? "yes" : "no"}
            onValueChange={(next) => {
              setDraft((current) => ({
                ...current,
                is18OrOlder: next === "yes",
              }));
              markEdited("is18OrOlder");
            }}
          >
            <SelectTrigger
              id="contact-age-18"
              data-ocid="roadie.contact.age18.select"
              className="touch-target w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="yes">
                {t("roadie.answers.field.yes")}
              </SelectItem>
              <SelectItem value="no">{t("roadie.answers.field.no")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="contact-age-21">
            {t("roadie.answers.field.is21OrOlder")}
          </Label>
          <Select
            value={draft.is21OrOlder ? "yes" : "no"}
            onValueChange={(next) => {
              setDraft((current) => ({
                ...current,
                is21OrOlder: next === "yes",
              }));
              markEdited("is21OrOlder");
            }}
          >
            <SelectTrigger
              id="contact-age-21"
              data-ocid="roadie.contact.age21.select"
              className="touch-target w-full"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="yes">
                {t("roadie.answers.field.yes")}
              </SelectItem>
              <SelectItem value="no">{t("roadie.answers.field.no")}</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="submit"
          className="touch-target"
          disabled={update.isPending}
          data-ocid="roadie.contact.save_button"
        >
          {t("common.save")}
        </Button>
        {update.isSuccess && (
          <output
            data-ocid="roadie.contact.success_state"
            className="text-sm text-accent"
          >
            {t("roadie.edit.saved")}
          </output>
        )}
        {update.isError && (
          <span
            role="alert"
            data-ocid="roadie.contact.error_state"
            className="text-sm text-destructive"
          >
            {t("roadie.edit.error")}
          </span>
        )}
      </div>
    </form>
  );
}

/**
 * A pointer-drawn signature canvas. Emits the drawn PNG bytes once the manager
 * lifts the pointer, so the signature is stored as real bytes rather than a
 * placeholder. Mirrors the kiosk signature canvas so drawing feels identical.
 */
function SignaturePad({
  onSigned,
  onClear,
  hasSignature,
}: {
  onSigned: (bytes: Uint8Array) => void;
  onClear: () => void;
  hasSignature: boolean;
}) {
  const { t } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);
  const [dirty, setDirty] = useState(false);

  const setupCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#14284B";
  }, []);

  // Set the canvas up once on mount. Deliberately no resize listener: a drawn
  // multi-stroke signature must survive a window resize or device rotation.
  useEffect(() => {
    setupCanvas();
  }, [setupCanvas]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    canvas.setPointerCapture(event.pointerId);
    drawingRef.current = true;
    const { x, y } = pointFromEvent(event);
    ctx.beginPath();
    ctx.moveTo(x, y);
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext("2d");
    if (!ctx) return;
    const { x, y } = pointFromEvent(event);
    ctx.lineTo(x, y);
    ctx.stroke();
    if (!dirty) setDirty(true);
  };

  const finishStroke = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      void blob.arrayBuffer().then((buffer) => {
        onSigned(new Uint8Array(buffer));
      });
    }, "image/png");
  };

  const clear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setDirty(false);
    onClear();
  };

  return (
    <div className="space-y-3">
      <canvas
        ref={canvasRef}
        data-ocid="roadie.availability.canvas_target"
        aria-label={t("roadie.field.availabilitySignature")}
        className="h-40 w-full touch-none rounded-md border border-dashed border-input bg-white"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerLeave={finishStroke}
        onPointerCancel={finishStroke}
      />
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <PenLine className="h-4 w-4" aria-hidden="true" />
          {hasSignature ? t("roadie.signed") : t("roadie.unsigned")}
        </p>
        <Button
          type="button"
          variant="outline"
          className="touch-target"
          data-ocid="roadie.availability.clear_button"
          onClick={clear}
          disabled={!dirty && !hasSignature}
        >
          <Eraser className="mr-2 h-4 w-4" aria-hidden="true" />
          {t("common.cancel")}
        </Button>
      </div>
    </div>
  );
}

/**
 * Availability grid with the manager re-sign flow. The manager draws on the
 * canvas and the drawn bytes are stored through the re-sign mutation, which
 * records the manager signature and clears the pending re-sign flag.
 */
function AvailabilityPanel({
  id,
  contactSet,
}: {
  id: RoadieId;
  contactSet: ContactSet;
}) {
  const { t } = useI18n();
  const resign = useResignAvailability();
  const [drawn, setDrawn] = useState<Uint8Array | null>(null);
  const selected = new Set(
    contactSet.availability.map((slot) => `${slot.day}:${slot.shift}`),
  );

  const saveSignature = () => {
    if (!drawn) return;
    resign.mutate(
      { id, signature: drawn },
      {
        onSuccess: () => {
          setDrawn(null);
        },
      },
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {contactSet.managerSignature ? (
          <StatusBadge tone="hired" ocid="roadie.availability.signed">
            {t("roadie.signed")}
            {contactSet.managerSignedAt !== undefined
              ? ` · ${formatTimestamp(contactSet.managerSignedAt)}`
              : ""}
          </StatusBadge>
        ) : (
          <StatusBadge tone="pending" ocid="roadie.availability.unsigned">
            {t("roadie.unsigned")}
          </StatusBadge>
        )}
        <span className="text-sm text-muted-foreground">
          {contactSet.managerSignature ? (
            <span className="inline-flex items-center gap-2">
              {t("roadie.field.availabilitySignature")}:
              <img
                src={refToDataUrl(contactSet.managerSignature) ?? ""}
                alt={t("roadie.field.availabilitySignature")}
                data-ocid="roadie.availability.signature_image"
                className="h-10 w-auto rounded border border-border bg-white"
              />
            </span>
          ) : (
            t("roadie.unsigned")
          )}
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[28rem] border-collapse text-sm">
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
              {SHIFTS.map((shift) => (
                <th
                  key={shift.value}
                  scope="col"
                  className="border-b border-border px-2 py-2 text-center font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
                >
                  {t(shift.labelKey)}
                </th>
              ))}
              <th
                scope="col"
                className="border-b border-border px-2 py-2 text-left font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
              >
                {t("availability.editor.title")}
              </th>
            </tr>
          </thead>
          <tbody>
            {WEEKDAYS.map((day) => {
              const dayHours = hoursForDay(
                contactSet.availabilityHours,
                day.value,
              );
              // Show the day's times beside the dots, or "Times not given" when
              // the day has no times recorded.
              const timesText = dayHours
                ? t("availability.summary.times", {
                    earliest: formatAvailabilityTime(
                      Number(dayHours.earliestStart),
                    ),
                    latest: formatAvailabilityTime(Number(dayHours.latestEnd)),
                  })
                : t("availability.summary.timesNotGiven");
              return (
                <tr key={day.value}>
                  <th
                    scope="row"
                    className="border-b border-border px-2 py-2 text-left font-medium text-foreground"
                  >
                    {t(day.labelKey)}
                  </th>
                  {SHIFTS.map((shift) => {
                    const key = `${day.value}:${shift.value}`;
                    return (
                      <td
                        key={shift.value}
                        className="border-b border-border px-2 py-2 text-center"
                      >
                        <span
                          aria-label={`${t(day.labelKey)} ${t(shift.labelKey)}`}
                          className={cn(
                            "inline-block h-3 w-3 rounded-full",
                            selected.has(key) ? "bg-accent" : "bg-muted",
                          )}
                        />
                      </td>
                    );
                  })}
                  <td
                    data-ocid={`roadie.availability.times.${day.value}`}
                    className="border-b border-border px-2 py-2 text-left text-xs text-muted-foreground"
                  >
                    {timesText}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 rounded-md border border-border bg-background p-3">
        <p className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">
          {t("roadie.field.availabilitySignature")}
        </p>
        <SignaturePad
          hasSignature={drawn !== null}
          onSigned={setDrawn}
          onClear={() => setDrawn(null)}
        />
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            className="touch-target"
            disabled={!drawn || resign.isPending}
            data-ocid="roadie.availability.resign_button"
            onClick={saveSignature}
          >
            <PenLine className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("roadie.field.availabilitySignature")}
          </Button>
          {resign.isSuccess && (
            <output
              data-ocid="roadie.availability.success_state"
              className="text-sm text-accent"
            >
              {t("roadie.signed")}
            </output>
          )}
          {resign.isError && (
            <span
              role="alert"
              data-ocid="roadie.availability.error_state"
              className="text-sm text-destructive"
            >
              {t("roadie.edit.error")}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * One editable date field for a paperwork item. The manager picks a day with
 * the native date input and saves it, or clears it with the Clear button. The
 * value is a `DateOnly` (UTC midnight nanoseconds) so the calendar day never
 * shifts with the device time zone. Clearing keeps the item ticked.
 */
function PaperworkDateField({
  id,
  label,
  value,
  disabled,
  ocid,
  onSave,
  onClear,
}: {
  id: string;
  label: string;
  value: DateOnly | null;
  disabled: boolean;
  ocid: string;
  onSave: (date: DateOnly) => void;
  onClear: () => void;
}) {
  const { t } = useI18n();
  const [draft, setDraft] = useState(() =>
    value !== null ? dateOnlyToInputValue(value) : "",
  );
  const parsed = inputValueToDateOnly(draft);

  return (
    <div className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1 space-y-1.5">
        <Label htmlFor={id} className="text-xs text-muted-foreground">
          {label}
        </Label>
        <Input
          id={id}
          type="date"
          value={draft}
          disabled={disabled}
          data-ocid={`${ocid}.input`}
          className="touch-target"
          onChange={(event) => setDraft(event.target.value)}
        />
      </div>
      <Button
        type="button"
        variant="outline"
        className="touch-target"
        disabled={disabled || parsed === null}
        data-ocid={`${ocid}.save_button`}
        onClick={() => {
          if (parsed !== null) onSave(parsed);
        }}
      >
        {t("common.save")}
      </Button>
      <Button
        type="button"
        variant="ghost"
        className="touch-target"
        disabled={disabled || value === null}
        data-ocid={`${ocid}.clear_button`}
        onClick={() => {
          setDraft("");
          onClear();
        }}
      >
        <Eraser className="mr-2 h-4 w-4" aria-hidden="true" />
        {t("roadie.paperwork.clearDate")}
      </Button>
    </div>
  );
}

/**
 * The manager-only paid dates and pay setup. Paid dates are offered for the
 * Digital Paperwork (onboarding), Policies & Procedures and Alcohol Certificate
 * items, matched by the item text the backend uses. The pay setup choice is
 * Direct deposit, Pay card or Not set and stores only the choice, never an
 * account or card number. Rendered only for Admin and Store Manager.
 */
function PaidDatesPanel({
  roadie,
  applicable,
  paidDates,
  paySetup,
}: {
  roadie: Roadie;
  applicable: ChecklistItem[];
  paidDates: Array<[string, DateOnly | null]>;
  paySetup: PaySetup;
}) {
  const { t } = useI18n();
  const savePaid = useSetPaperworkPaidDate();
  const savePaySetup = useSetPaySetup();
  const paidById = new Map(paidDates);
  const paidItems = applicable.filter((item) => {
    const lower = item.text.toLowerCase();
    return (
      lower.includes("digital paperwork") ||
      lower.includes("policies") ||
      lower.includes("alcohol")
    );
  });
  const busy = savePaid.isPending || savePaySetup.isPending;

  return (
    <div className="space-y-5 rounded-md border border-border bg-background p-4">
      <div className="space-y-3">
        <div>
          <h3 className="font-display text-sm font-semibold uppercase tracking-wide text-foreground">
            {t("roadie.paperwork.paidTitle")}
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {t("roadie.paperwork.paidHint")}
          </p>
        </div>
        {paidItems.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("roadie.paperwork.empty")}
          </p>
        ) : (
          <ul className="space-y-3">
            {paidItems.map((item) => {
              const key = item.id.toString();
              return (
                <li key={key} className="space-y-1.5">
                  <p className="text-sm font-medium text-foreground">
                    {item.text}
                  </p>
                  <PaperworkDateField
                    id={`paid-${key}`}
                    label={t("roadie.paperwork.paidLabel")}
                    value={paidById.get(key) ?? null}
                    disabled={busy}
                    ocid="roadie.paperwork.paid_date"
                    onSave={(date) =>
                      savePaid.mutate({
                        roadieId: roadie.id,
                        itemId: key,
                        date,
                      })
                    }
                    onClear={() =>
                      savePaid.mutate({
                        roadieId: roadie.id,
                        itemId: key,
                        date: null,
                      })
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="pay-setup" className="text-xs text-muted-foreground">
          {t("roadie.paperwork.paySetupLabel")}
        </Label>
        <Select
          value={paySetup}
          disabled={busy}
          onValueChange={(next) =>
            savePaySetup.mutate({
              roadieId: roadie.id,
              paySetup: next as PaySetup,
            })
          }
        >
          <SelectTrigger
            id="pay-setup"
            data-ocid="roadie.paperwork.pay_setup.select"
            className="touch-target w-full"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={PaySetup.directDeposit}>
              {t("roadie.paperwork.paySetup.directDeposit")}
            </SelectItem>
            <SelectItem value={PaySetup.payCard}>
              {t("roadie.paperwork.paySetup.payCard")}
            </SelectItem>
            <SelectItem value={PaySetup.notSet}>
              {t("roadie.paperwork.paySetup.notSet")}
            </SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-muted-foreground">
          {t("roadie.paperwork.paySetupHint")}
        </p>
      </div>

      {savePaid.isError || savePaySetup.isError ? (
        <p
          role="alert"
          data-ocid="roadie.paperwork.paid_error_state"
          className="text-sm text-destructive"
        >
          {t("roadie.paperwork.saveError")}
        </p>
      ) : null}
    </div>
  );
}

/**
 * The paperwork checklist for one roadie. Shows only the items that apply to
 * them (respecting "Only alcohol positions" and "Only under 18"), each with its
 * stored checked state. Items are checked in order: an item can only be checked
 * once every applicable item above it is checked, so a later item whose
 * predecessor is unchecked is disabled and shows a "Finish <previous item>
 * first" hint. Unchecking an item also unchecks every item below it. Admin and
 * Store Manager may toggle an item, which saves through `setPaperworkItems`;
 * every other role sees the list read-only. A "Paperwork x of y" line and a
 * Complete badge summarise progress.
 */
function PaperworkChecklist({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const id = roadie.id;
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayEdit = canEditRoadie(role);
  const { data: checklists } = useChecklists();
  const { data: positions } = usePositions();
  const { data: checkoff, isLoading } = useOrientationCheckoff(id, true);
  const save = useSetPaperworkItems();
  const saveDate = useSetPaperworkItemDate();

  const position = (positions ?? []).find(
    (entry) => entry.id === roadie.mainPositionId,
  );
  const needsAlcohol = position?.needsAlcoholCert ?? false;
  const applicable: ChecklistItem[] = (checklists?.paperwork ?? []).filter(
    (item) =>
      item.enabled &&
      (!item.requiresAlcoholCert || needsAlcohol) &&
      (!item.minorOnly || roadie.isMinor),
  );
  const checked = new Set(checkoff?.paperworkItems ?? []);
  const tickedById = new Map(
    (checkoff?.paperworkDates ?? []).map((entry) => [entry.itemId, entry.date]),
  );
  const done = applicable.filter((item) => checked.has(item.id.toString()));
  const complete = applicable.length > 0 && done.length === applicable.length;

  // The first applicable item that is not checked. Every item after it is
  // blocked until it is checked, so the order is enforced top to bottom.
  const firstUnchecked = applicable.findIndex(
    (item) => !checked.has(item.id.toString()),
  );

  const toggle = (index: number, next: boolean) => {
    const item = applicable[index];
    if (!item) return;
    const ids = new Set(checked);
    if (next) {
      ids.add(item.id.toString());
    } else {
      // Unchecking an item also clears every item below it, so the list can
      // never hold a checked item after an unchecked one.
      for (let i = index; i < applicable.length; i += 1) {
        const below = applicable[i];
        if (below) ids.delete(below.id.toString());
      }
    }
    save.mutate({ roadieId: id, paperworkItems: [...ids] });
  };

  if (isLoading) return <LoadingState label={t("common.loading")} />;
  if (applicable.length === 0) {
    return <EmptyState title={t("roadie.paperwork.empty")} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <span
          data-ocid="roadie.paperwork.progress"
          className="font-display text-sm font-semibold uppercase tracking-wide text-foreground"
        >
          {t("roadie.paperwork.progress", {
            done: done.length,
            total: applicable.length,
          })}
        </span>
        {complete && (
          <StatusBadge tone="hired" ocid="roadie.paperwork.complete">
            <Check className="mr-1 h-3.5 w-3.5" aria-hidden="true" />
            {t("roadie.paperwork.complete")}
          </StatusBadge>
        )}
      </div>

      <ul className="space-y-3">
        {applicable.map((item, index) => {
          const key = item.id.toString();
          const isChecked = checked.has(key);
          // An item is blocked while any item above it is still unchecked.
          const blocked = firstUnchecked !== -1 && index > firstUnchecked;
          const previous = index > 0 ? applicable[index - 1] : undefined;
          return (
            <li key={key} className="flex items-start gap-3">
              <Checkbox
                id={`paperwork-${key}`}
                checked={isChecked}
                disabled={!mayEdit || save.isPending || blocked}
                data-ocid="roadie.paperwork.checkbox"
                onCheckedChange={(next) => toggle(index, next === true)}
              />
              <div className="min-w-0 flex-1">
                <Label
                  htmlFor={`paperwork-${key}`}
                  className="text-sm font-normal text-foreground"
                >
                  {item.text}
                  {item.minorOnly && (
                    <span className="ml-2 text-xs text-muted-foreground">
                      {t("roadie.minor")}
                    </span>
                  )}
                </Label>
                {blocked && previous && (
                  <p
                    data-ocid="roadie.paperwork.finish_first"
                    className="mt-0.5 text-xs text-muted-foreground"
                  >
                    {t("roadie.paperwork.finishFirst", {
                      item: previous.text,
                    })}
                  </p>
                )}
                {isChecked && (
                  <div className="mt-2 space-y-1.5">
                    <p
                      data-ocid="roadie.paperwork.ticked_on"
                      className="text-xs text-muted-foreground"
                    >
                      {tickedById.has(key)
                        ? t("roadie.paperwork.tickedOn", {
                            date: formatDateOnly(
                              tickedById.get(key) as DateOnly,
                            ),
                          })
                        : t("roadie.paperwork.noDate")}
                    </p>
                    {mayEdit && (
                      <PaperworkDateField
                        id={`paperwork-date-${key}`}
                        label={t("roadie.paperwork.dateLabel")}
                        value={tickedById.get(key) ?? null}
                        disabled={saveDate.isPending}
                        ocid="roadie.paperwork.item_date"
                        onSave={(date) =>
                          saveDate.mutate({ roadieId: id, itemId: key, date })
                        }
                        onClear={() =>
                          saveDate.mutate({
                            roadieId: id,
                            itemId: key,
                            date: null,
                          })
                        }
                      />
                    )}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>

      {mayEdit && checkoff && (
        <PaidDatesPanel
          roadie={roadie}
          applicable={applicable}
          paidDates={checkoff.paidDates}
          paySetup={checkoff.paySetup}
        />
      )}

      {save.isError && (
        <p
          role="alert"
          data-ocid="roadie.paperwork.error_state"
          className="text-sm text-destructive"
        >
          {t("roadie.paperwork.saveError")}
        </p>
      )}
    </div>
  );
}

/**
 * Shirt and hat size editor. Sizes are not contact information, so they are
 * shown to any read-capable role; only Admin and Store Manager may change them,
 * saving through the existing `updateRoadieDetails` path. The hat option labels
 * reuse the shared kiosk copy so a size reads the same everywhere.
 */
function SizesEditor({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayEdit = canEditRoadie(role);
  const update = useUpdateRoadieDetails();
  const [draft, setDraft] = useState({
    shirtSize: roadie.profile.shirtSize ?? "",
    hatSize: roadie.profile.hatSize ?? "",
  });

  const save = (next: { shirtSize: string; hatSize: string }) => {
    update.mutate({
      id: roadie.id,
      profile: {
        ...roadie.profile,
        shirtSize: next.shirtSize || undefined,
        hatSize: next.hatSize || undefined,
      },
    });
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">{t("manager.sizes.body")}</p>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="manager-shirt-size">
            {t("roadie.field.shirtSize")}
          </Label>
          <Select
            value={draft.shirtSize || undefined}
            disabled={!mayEdit || update.isPending}
            onValueChange={(next) => {
              setDraft((current) => ({ ...current, shirtSize: next }));
              save({ ...draft, shirtSize: next });
            }}
          >
            <SelectTrigger
              id="manager-shirt-size"
              data-ocid="roadie.manager.shirt_size.select"
              className="touch-target w-full"
            >
              <SelectValue placeholder={t("roadie.field.none")} />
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
          <Label htmlFor="manager-hat-size">{t("roadie.field.hatSize")}</Label>
          <Select
            value={draft.hatSize || undefined}
            disabled={!mayEdit || update.isPending}
            onValueChange={(next) => {
              setDraft((current) => ({ ...current, hatSize: next }));
              save({ ...draft, hatSize: next });
            }}
          >
            <SelectTrigger
              id="manager-hat-size"
              data-ocid="roadie.manager.hat_size.select"
              className="touch-target w-full"
            >
              <SelectValue placeholder={t("roadie.field.none")} />
            </SelectTrigger>
            <SelectContent>
              {HAT_SIZES.map((size) => (
                <SelectItem key={size} value={size}>
                  {hatSizeLabel(size, t, {
                    "One size": "profile.hat.oneSize",
                    "S/M": "profile.hat.sm",
                    "L/XL": "profile.hat.lxl",
                  })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {update.isSuccess && (
        <output
          data-ocid="roadie.manager.sizes.success_state"
          className="text-sm text-accent"
        >
          {t("roadie.edit.saved")}
        </output>
      )}
      {update.isError && (
        <span
          role="alert"
          data-ocid="roadie.manager.sizes.error_state"
          className="text-sm text-destructive"
        >
          {t("roadie.edit.error")}
        </span>
      )}
    </div>
  );
}

/**
 * Render one change-history row's plain-language label. Paperwork changes show
 * the item-by-item detail the backend records; every other action maps to a
 * fixed label, falling back to the raw action name for unknown actions.
 */
function ChangeHistoryLabel({ row }: { row: ChangeLogRow }) {
  const { t } = useI18n();
  const key = changeLogActionKey(row.action);
  const label = key ? t(key) : row.action;

  const paperwork = row.paperworkDetail
    ? parsePaperworkDetail(row.paperworkDetail)
    : [];
  const items = paperwork.map((change) =>
    t(
      change.checked
        ? "roadie.changeHistory.itemChecked"
        : "roadie.changeHistory.itemUnchecked",
      { name: change.name },
    ),
  );
  const joined = items.join(t("roadie.changeHistory.itemsAnd"));

  return (
    <span className="font-display text-sm font-semibold uppercase tracking-wide text-foreground">
      {label}
      {joined && (
        <span className="ml-2 font-body text-sm font-normal normal-case tracking-normal text-muted-foreground">
          {joined}
        </span>
      )}
    </span>
  );
}

/** The change history for one roadie, with consecutive repeats collapsed. */
function ChangeHistory({ id }: { id: RoadieId }) {
  const { t } = useI18n();
  const { data: changeLog } = useRoadieChangeLog(id);
  const rows = useMemo(() => collapseChangeLog(changeLog ?? []), [changeLog]);

  if (rows.length === 0) {
    return <EmptyState title={t("roadie.changeHistory.empty")} />;
  }

  return (
    <ul className="space-y-3">
      {rows.map((row) => (
        <li
          key={row.id}
          data-ocid="roadie.change_history.item"
          className="rounded-md border border-border bg-background p-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex flex-wrap items-center gap-2">
              <ChangeHistoryLabel row={row} />
              {row.count > 1 && (
                <span
                  data-ocid="roadie.change_history.repeated"
                  className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground"
                >
                  {t("roadie.changeHistory.repeated", { count: row.count })}
                </span>
              )}
            </span>
            <span className="text-xs text-muted-foreground">
              {formatTimestamp(row.at)}
            </span>
          </div>
          {row.detail && (
            <p className="mt-1 break-words text-sm text-muted-foreground">
              {row.detail}
            </p>
          )}
          {row.touchesContactSet && (
            <span className="mt-2 inline-block text-xs text-muted-foreground">
              {t("roadie.changeHistory.touchesContact")}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

/**
 * Mark an existing roadie hourly or non-hourly. Only an hourly roadie carries a
 * roadie number, so turning hourly off clears the number and turning it on
 * issues the next number when the roadie has none. Admin and Store Manager may
 * change it; every other role sees the current choice read-only.
 */
function HourlyControl({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayEdit = canEditRoadie(role);
  const save = useSetRoadieHourly();

  return (
    <div className="space-y-1.5">
      <Label htmlFor="manager-hourly" className="text-xs text-muted-foreground">
        {t("roadie.hourly.title")}
      </Label>
      <Select
        value={roadie.isHourly ? "hourly" : "not-hourly"}
        disabled={!mayEdit || save.isPending}
        onValueChange={(next) =>
          save.mutate({ roadieId: roadie.id, isHourly: next === "hourly" })
        }
      >
        <SelectTrigger
          id="manager-hourly"
          data-ocid="roadie.manager.hourly.select"
          className="touch-target w-full"
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="hourly">{t("roadie.hourly.yes")}</SelectItem>
          <SelectItem value="not-hourly">{t("roadie.hourly.no")}</SelectItem>
        </SelectContent>
      </Select>
      <p className="text-xs text-muted-foreground">{t("roadie.hourly.hint")}</p>
      {save.isError && (
        <p
          role="alert"
          data-ocid="roadie.manager.hourly.error_state"
          className="text-sm text-destructive"
        >
          {t("roadie.hourly.saveError")}
        </p>
      )}
    </div>
  );
}

/**
 * The Needs contact mark for one roadie. Shows the current state and its reason
 * when it is on. A role that can approve sign-ups may turn it on or off with an
 * optional reason of at most 200 characters; every other role sees it read-only.
 */
function NeedsContactPanel({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayEdit = canSetNeedsContact(role);
  const save = useSetNeedsContact();
  const mark = roadie.needsContact;
  const [reason, setReason] = useState(mark.reason ?? "");
  const tooLong = reason.length > NEEDS_CONTACT_REASON_MAX;

  const setActive = (active: boolean) => {
    if (tooLong) return;
    save.mutate({
      roadieId: roadie.id,
      active,
      reason: reason.trim() === "" ? null : reason.trim(),
    });
  };

  return (
    <div className="space-y-3" data-ocid="roadie.needsContact.panel">
      <div className="flex flex-wrap items-center gap-3">
        {mark.active ? (
          <StatusBadge tone="pending" ocid="roadie.needsContact.on_badge">
            {t("roadie.needsContact.on")}
          </StatusBadge>
        ) : (
          <StatusBadge tone="hired" ocid="roadie.needsContact.off_badge">
            {t("roadie.needsContact.off")}
          </StatusBadge>
        )}
        {mark.active && mark.reason && (
          <span
            data-ocid="roadie.needsContact.reason_text"
            className="break-words text-sm text-foreground"
          >
            {mark.reason}
          </span>
        )}
      </div>

      {mayEdit ? (
        <div className="space-y-2">
          <p className="text-xs text-muted-foreground">
            {t("roadie.needsContact.hint")}
          </p>
          <div className="space-y-1.5">
            <Label htmlFor="needs-contact-reason">
              {t("roadie.needsContact.reason")}
            </Label>
            <Input
              id="needs-contact-reason"
              value={reason}
              maxLength={NEEDS_CONTACT_REASON_MAX + 40}
              placeholder={t("roadie.needsContact.reasonPlaceholder")}
              aria-invalid={tooLong}
              aria-describedby={
                tooLong ? "needs-contact-reason-error" : undefined
              }
              onChange={(event) => setReason(event.target.value)}
              data-ocid="roadie.needsContact.reason_input"
              className="touch-target"
            />
            {tooLong && (
              <p
                id="needs-contact-reason-error"
                role="alert"
                data-ocid="roadie.needsContact.reason_error"
                className="text-sm text-destructive"
              >
                {t("roadie.needsContact.reasonTooLong", {
                  max: NEEDS_CONTACT_REASON_MAX,
                })}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button
              type="button"
              className="touch-target rounded-full font-display uppercase tracking-wider"
              disabled={save.isPending || tooLong || mark.active}
              data-ocid="roadie.needsContact.on_button"
              onClick={() => setActive(true)}
            >
              {t("roadie.needsContact.on")}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="touch-target rounded-full"
              disabled={save.isPending || tooLong || !mark.active}
              data-ocid="roadie.needsContact.off_button"
              onClick={() => setActive(false)}
            >
              {t("roadie.needsContact.off")}
            </Button>
            {save.isPending && (
              <span className="text-sm text-muted-foreground">
                {t("roadie.needsContact.saving")}
              </span>
            )}
            {save.isSuccess && !save.isPending && (
              <output
                data-ocid="roadie.needsContact.success_state"
                className="text-sm text-accent"
              >
                {t("roadie.needsContact.saved")}
              </output>
            )}
            {save.isError && (
              <span
                role="alert"
                data-ocid="roadie.needsContact.error_state"
                className="text-sm text-destructive"
              >
                {t("roadie.needsContact.error")}
              </span>
            )}
          </div>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          {t("roadie.needsContact.readOnly")}
        </p>
      )}
    </div>
  );
}

/** The manager-only tab: contact set, availability, paperwork, history. */
export function ManagerTab({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const id = roadie.id;
  const { data: contactSet, isLoading } = useContactSet(id, true);
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayEditAnswers = canEditAnswers(role);
  const setPhoto = useSetRoadiePhoto();
  const [answersOpen, setAnswersOpen] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);

  return (
    <div className="space-y-5" data-ocid="roadie.manager.panel">
      <p className="text-sm text-muted-foreground">{t("roadie.managerOnly")}</p>

      {mayEditAnswers && contactSet && (
        <div
          data-ocid="roadie.manager.answers_actions"
          className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-card p-4 shadow-subtle"
        >
          <Button
            type="button"
            className="touch-target rounded-full font-display uppercase tracking-wider"
            data-ocid="roadie.manager.edit_answers_button"
            onClick={() => setAnswersOpen(true)}
          >
            <Pencil className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("roadie.answers.edit")}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="touch-target rounded-full"
            data-ocid="roadie.manager.adjust_photo_button"
            onClick={() => setPhotoOpen(true)}
          >
            <Camera className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("roadie.answers.photo")}
          </Button>
          {setPhoto.isError && (
            <span
              role="alert"
              data-ocid="roadie.manager.photo_error_state"
              className="text-sm text-destructive"
            >
              {t("photo.crop.error")}
            </span>
          )}
        </div>
      )}

      <Section title={t("manager.sizes.title")} ocid="roadie.manager.sizes">
        <SizesEditor roadie={roadie} />
      </Section>

      <Section title={t("roadie.hourly.title")} ocid="roadie.manager.hourly">
        <HourlyControl roadie={roadie} />
      </Section>

      <Section
        title={t("roadie.section.contact")}
        ocid="roadie.manager.contact"
      >
        {isLoading ? (
          <LoadingState label={t("common.loading")} />
        ) : contactSet ? (
          <ContactEditor id={id} contactSet={contactSet} />
        ) : (
          <EmptyState title={t("roadie.manager.empty")} />
        )}
      </Section>

      <Section
        title={t("roadie.needsContact")}
        ocid="roadie.manager.needs_contact"
      >
        <NeedsContactPanel roadie={roadie} />
      </Section>

      <Section
        title={t("roadie.field.orientation")}
        ocid="roadie.manager.orientation"
      >
        <OrientationSessionControl roadie={roadie} />
      </Section>

      <Section title={t("roadie.ppClass.title")} ocid="roadie.manager.pp_class">
        <PpClassControl roadie={roadie} />
      </Section>

      <Section
        title={t("roadie.section.availability")}
        ocid="roadie.manager.availability"
      >
        {contactSet ? (
          <AvailabilityPanel id={id} contactSet={contactSet} />
        ) : (
          <EmptyState title={t("roadie.manager.empty")} />
        )}
      </Section>

      <Section
        title={t("roadie.section.paperwork")}
        ocid="roadie.manager.paperwork"
      >
        <PaperworkChecklist roadie={roadie} />
      </Section>

      <Section
        title={t("roadie.field.corporateId")}
        ocid="roadie.manager.corporate"
      >
        <Field
          label={t("roadie.field.corporateId")}
          value={roadie.corporateEmployeeId ?? t("roadie.field.none")}
        />
      </Section>

      <Section
        title={t("roadie.section.changeHistory")}
        ocid="roadie.manager.change_history"
      >
        <ChangeHistory id={id} />
      </Section>

      {mayEditAnswers && contactSet && (
        <>
          <EditRoadieAnswersDialog
            roadie={roadie}
            contactSet={contactSet}
            open={answersOpen}
            onOpenChange={setAnswersOpen}
          />
          <PhotoCropDialog
            open={photoOpen}
            onOpenChange={setPhotoOpen}
            initialFile={refToFile(roadie.photoOriginal)}
            saving={setPhoto.isPending}
            error={setPhoto.isError}
            onSaved={(photo) => {
              setPhoto.mutate(
                { id, photo },
                {
                  onSuccess: () => setPhotoOpen(false),
                },
              );
            }}
          />
        </>
      )}
    </div>
  );
}
