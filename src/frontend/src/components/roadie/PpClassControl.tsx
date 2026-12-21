import { type Roadie, Role } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useAccessState } from "@/hooks/useAccess";
import { useI18n } from "@/hooks/useI18n";
import {
  useAllPpClasses,
  usePpClassOptions,
  useSetRoadiePpClass,
  useStoreInfo,
} from "@/hooks/useQueries";
import { formatPpClass, formatPpClassWithPast } from "@/lib/ppClass";
import { CalendarClock, Eraser, Loader2 } from "lucide-react";
import { useState } from "react";

/** The sentinel value the dropdown uses for "no class picked". */
const NONE_VALUE = "none";

/**
 * The manager tab's P&P class row: the roadie's current class (or a clear
 * "No class" state) with a dropdown to change it and a Clear control. The
 * backend records the change in the change log and refuses a role that may not
 * set it, so the controls render only for a role the backend accepts.
 */
export function PpClassControl({ roadie }: { roadie: Roadie }) {
  const { t } = useI18n();
  const access = useAccessState();
  const role = access.kind === "granted" ? access.grant.role : undefined;
  const mayChange = canSetPpClass(role);

  const { data: store } = useStoreInfo();
  const timeZone = store?.timeZone;
  const pastLabel = t("roadie.ppClass.past");
  // The dropdown offers upcoming classes only; the current class is resolved
  // against every class so it stays visible after its date passes.
  const { data: options, isLoading } = usePpClassOptions();
  const { data: allClasses } = useAllPpClasses(canReadAllPpClasses(role));
  const save = useSetRoadiePpClass();
  const [error, setError] = useState<string | null>(null);

  const classes = options ?? [];
  const currentId = roadie.ppClassEventId;
  const current =
    currentId === undefined
      ? undefined
      : (allClasses ?? classes).find((option) => option.id === currentId);

  const onChange = (value: string) => {
    setError(null);
    save.mutate(
      {
        roadieId: roadie.id,
        eventId: value === NONE_VALUE ? null : BigInt(value),
      },
      {
        onError: (err) =>
          setError(err instanceof Error ? err.message : t("common.error")),
      },
    );
  };

  const onClear = () => {
    setError(null);
    save.mutate(
      { roadieId: roadie.id, eventId: null },
      {
        onError: (err) =>
          setError(err instanceof Error ? err.message : t("common.error")),
      },
    );
  };

  return (
    <div className="space-y-3" data-ocid="roadie.ppClass.panel">
      <p
        data-ocid="roadie.ppClass.current"
        className="break-words text-sm text-foreground"
      >
        {isLoading ? (
          t("common.loading")
        ) : current ? (
          <span className="font-medium">
            {formatPpClassWithPast(current, timeZone, pastLabel)}
          </span>
        ) : (
          <span
            data-ocid="roadie.ppClass.none"
            className="text-muted-foreground"
          >
            {t("roadie.ppClass.none")}
          </span>
        )}
      </p>

      {mayChange && (
        <div className="flex flex-wrap items-end gap-2">
          <div className="min-w-0 flex-1 space-y-1.5">
            <label
              htmlFor="roadie-pp-class"
              className="font-display text-[11px] font-semibold uppercase tracking-widest text-muted-foreground"
            >
              {t("roadie.ppClass.label")}
            </label>
            <Select
              value={
                currentId === undefined ? NONE_VALUE : currentId.toString()
              }
              disabled={isLoading || save.isPending}
              onValueChange={onChange}
            >
              <SelectTrigger
                id="roadie-pp-class"
                data-ocid="roadie.ppClass.select"
                className="touch-target w-full"
              >
                <SelectValue placeholder={t("roadie.ppClass.placeholder")} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem
                  value={NONE_VALUE}
                  data-ocid="roadie.ppClass.none.option"
                >
                  {t("roadie.ppClass.none")}
                </SelectItem>
                {classes.map((option) => (
                  <SelectItem
                    key={option.id.toString()}
                    value={option.id.toString()}
                    data-ocid="roadie.ppClass.option"
                  >
                    {formatPpClass(option, timeZone)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Button
            type="button"
            variant="ghost"
            className="touch-target"
            data-ocid="roadie.ppClass.clear_button"
            disabled={save.isPending || currentId === undefined}
            onClick={onClear}
          >
            {save.isPending ? (
              <Loader2
                className="mr-2 h-4 w-4 animate-spin"
                aria-hidden="true"
              />
            ) : (
              <Eraser className="mr-2 h-4 w-4" aria-hidden="true" />
            )}
            {t("roadie.ppClass.clear")}
          </Button>
        </div>
      )}

      {mayChange && classes.length === 0 && !isLoading && (
        <p
          data-ocid="roadie.ppClass.empty_state"
          className="flex items-center gap-2 text-xs text-muted-foreground"
        >
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
          {t("roadie.ppClass.noClasses")}
        </p>
      )}

      {error && (
        <p
          role="alert"
          data-ocid="roadie.ppClass.error_state"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Whether a role may read every P&P class, past and upcoming. Mirrors the
 * backend's `requireLeaderTalkReader` gate on `listAllPpClasses` so the read is
 * never attempted for a role the backend refuses.
 */
function canReadAllPpClasses(role: Role | undefined): boolean {
  return (
    role === Role.admin ||
    role === Role.managingPartner ||
    role === Role.storeManager ||
    role === Role.trainingManager ||
    role === Role.kitchenManager ||
    role === Role.serviceManager ||
    role === Role.leadership ||
    role === Role.visitingManager
  );
}

/**
 * Whether a role may set a roadie's P&P class: Admin, Managing Partner, Store
 * Manager, Training Manager, Kitchen Manager or Service Manager. Mirrors the
 * backend's `roleCanSetPpClass` so the controls never trigger a refused write.
 */
function canSetPpClass(role: Role | undefined): boolean {
  return (
    role === Role.admin ||
    role === Role.managingPartner ||
    role === Role.storeManager ||
    role === Role.trainingManager ||
    role === Role.kitchenManager ||
    role === Role.serviceManager
  );
}
