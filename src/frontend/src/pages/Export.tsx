import type { ExportData, OrientationCheckoff } from "@/backend";
import { createActor } from "@/backend";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { canDownloadFullExport, useAccessState } from "@/hooks/useAccess";
import { useI18n } from "@/hooks/useI18n";
import {
  useChecklists,
  useCoverage,
  useFullExport,
  usePositions,
  useRoadies,
  useShareableExport,
  useStoreInfo,
} from "@/hooks/useQueries";
import { type ExportVariant, downloadExport } from "@/lib/export";
import {
  type PeopleMatrixExtras,
  downloadPeopleMatrix,
} from "@/lib/peopleMatrix";
import { useActor } from "@caffeineai/core-infrastructure";
import { Download, FileSpreadsheet, Lock, Table2 } from "lucide-react";
import { useState } from "react";

/**
 * Whether the caller may download the Full export with contact details. Admin
 * and Store Manager only; the Integration role reaches this page for the
 * Shareable export alone, so the Full card stays locked for it.
 */
function useCanDownloadFull(): boolean {
  const access = useAccessState();
  return access.kind === "granted" && canDownloadFullExport(access.grant.role);
}

function ExportCard({
  title,
  hint,
  data,
  isLoading,
  isError,
  onRetry,
  onDownload,
  variant,
  filename,
  ocid,
  locked,
  lockedHint,
  timeZone,
}: {
  title: string;
  hint: string;
  data: ExportData | null | undefined;
  isLoading: boolean;
  isError: boolean;
  onRetry: () => void;
  onDownload?: () => Promise<ExportData>;
  variant: ExportVariant;
  filename: string;
  ocid: string;
  locked?: boolean;
  lockedHint?: string;
  timeZone?: string;
}) {
  const { t } = useI18n();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    setDownloadError(false);
    try {
      const payload = onDownload ? await onDownload() : data;
      if (!payload) return;
      await downloadExport(payload, variant, filename, timeZone);
    } catch {
      setDownloadError(true);
    } finally {
      setIsDownloading(false);
    }
  }

  const canDownload = !!data || !!onDownload;

  return (
    <section
      data-ocid={ocid}
      className="flex flex-col rounded-lg border border-border bg-card p-5 shadow-subtle"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground"
          aria-hidden="true"
        >
          <FileSpreadsheet className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">
            {title}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        </div>
      </div>

      {locked ? (
        <div
          data-ocid={`${ocid}.locked_state`}
          className="mt-4 flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-3 text-sm text-muted-foreground"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{lockedHint}</span>
        </div>
      ) : (
        <>
          {isLoading && (
            <LoadingState
              label={t("export.loading")}
              className="mt-4"
              ocid={`${ocid}.loading_state`}
            />
          )}
          {isError && (
            <ErrorState
              message={t("export.error")}
              onRetry={onRetry}
              className="mt-4"
              ocid={`${ocid}.error_state`}
            />
          )}

          {data && (
            <dl className="mt-4 grid grid-cols-3 gap-3">
              <div>
                <dt className="font-display text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("export.grandTotal")}
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {data.grandTotal.toString()}
                </dd>
              </div>
              <div>
                <dt className="font-display text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("export.fohTotal")}
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {data.fohTotal.toString()}
                </dd>
              </div>
              <div>
                <dt className="font-display text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  {t("export.bohTotal")}
                </dt>
                <dd className="font-display text-2xl font-bold">
                  {data.bohTotal.toString()}
                </dd>
              </div>
            </dl>
          )}

          {canDownload && (
            <>
              {downloadError && (
                <p
                  data-ocid={`${ocid}.download_error`}
                  className="mt-3 text-sm text-destructive"
                >
                  {t("export.error")}
                </p>
              )}

              <Button
                type="button"
                className="touch-target mt-4 w-full sm:w-auto"
                data-ocid={`${ocid}.download_button`}
                disabled={isDownloading}
                onClick={() => void handleDownload()}
              >
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
                {isDownloading
                  ? t("common.loading")
                  : t("export.action.download")}
              </Button>
            </>
          )}
        </>
      )}
    </section>
  );
}

/**
 * The People Matrix card: the Full export data plus the coverage result, built
 * into the store's multi-sheet workbook. Gated exactly like the Full export, so
 * only the roles that may download contact details see it unlocked.
 */
function PeopleMatrixCard({ locked }: { locked: boolean }) {
  const { t } = useI18n();
  const { actor } = useActor(createActor);
  const full = useFullExport();
  const coverage = useCoverage(!locked);
  const roadies = useRoadies();
  const positions = usePositions();
  const checklists = useChecklists();
  const storeInfo = useStoreInfo();
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState(false);

  async function handleDownload() {
    setIsDownloading(true);
    setDownloadError(false);
    try {
      const data = await full.mutateAsync();
      const roadieList = roadies.data ?? [];
      const checkoffs = new Map<string, OrientationCheckoff>();
      if (actor) {
        const results = await Promise.all(
          roadieList.map(async (roadie) => {
            const checkoff = await actor.getOrientationCheckoff(roadie.id);
            return [roadie.id.toString(), checkoff] as const;
          }),
        );
        for (const [id, checkoff] of results) {
          if (checkoff) checkoffs.set(id, checkoff);
        }
      }
      const paperwork = checklists.data?.paperwork ?? [];
      const findItem = (needle: string) =>
        paperwork
          .find((item) => item.text.toLowerCase().includes(needle))
          ?.id.toString() ?? "";
      const extras: PeopleMatrixExtras = {
        roadies: roadieList,
        positions: positions.data ?? [],
        checkoffs,
        paidItemIds: {
          onboarding: findItem("digital paperwork"),
          policies: findItem("policies"),
          alcohol: findItem("alcohol"),
        },
      };
      await downloadPeopleMatrix(
        data,
        coverage.data ?? null,
        extras,
        "roadie-people-matrix.xlsx",
        storeInfo.data?.timeZone,
      );
    } catch {
      setDownloadError(true);
    } finally {
      setIsDownloading(false);
    }
  }

  return (
    <section
      data-ocid="export.people_matrix.section"
      className="flex flex-col rounded-lg border border-border bg-card p-5 shadow-subtle"
    >
      <div className="flex items-start gap-3">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground"
          aria-hidden="true"
        >
          <Table2 className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <h2 className="font-display text-lg font-bold uppercase tracking-wide">
            {t("export.peopleMatrix")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("export.peopleMatrix.hint")}
          </p>
        </div>
      </div>

      {locked ? (
        <div
          data-ocid="export.people_matrix.locked_state"
          className="mt-4 flex items-center gap-2 rounded-md border border-dashed border-border bg-muted/40 px-3 py-3 text-sm text-muted-foreground"
        >
          <Lock className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t("export.peopleMatrix.locked")}</span>
        </div>
      ) : (
        <>
          {downloadError && (
            <p
              data-ocid="export.people_matrix.download_error"
              className="mt-3 text-sm text-destructive"
            >
              {t("export.peopleMatrix.error")}
            </p>
          )}
          <Button
            type="button"
            className="touch-target mt-4 w-full sm:w-auto"
            data-ocid="export.people_matrix.download_button"
            disabled={isDownloading}
            onClick={() => void handleDownload()}
          >
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            {isDownloading
              ? t("export.peopleMatrix.building")
              : t("export.peopleMatrix.download")}
          </Button>
        </>
      )}
    </section>
  );
}

export default function ExportPage() {
  const { t } = useI18n();
  const canFull = useCanDownloadFull();
  const shareable = useShareableExport();
  const full = useFullExport();
  const storeInfo = useStoreInfo();
  const timeZone = storeInfo.data?.timeZone;

  const hasAnyData = !!shareable.data || (canFull && !!full.data);
  const settled = !shareable.isLoading && !full.isPending;

  return (
    <div className="space-y-6" data-ocid="export.page">
      <PageHeader title={t("export.title")} subtitle={t("export.subtitle")} />

      {settled && !hasAnyData && (
        <EmptyState title={t("export.empty")} ocid="export.empty_state" />
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <ExportCard
          title={t("export.shareable")}
          hint={t("export.shareable.hint")}
          data={shareable.data}
          isLoading={shareable.isLoading}
          isError={shareable.isError}
          onRetry={() => void shareable.refetch()}
          variant="shareable"
          filename="roadie-shareable-export.xlsx"
          ocid="export.shareable.section"
          timeZone={timeZone}
        />
        <ExportCard
          title={t("export.full")}
          hint={t("export.full.hint")}
          data={full.data}
          isLoading={full.isPending}
          isError={full.isError}
          onRetry={() => void full.reset()}
          onDownload={() => full.mutateAsync()}
          variant="full"
          filename="roadie-full-export.xlsx"
          ocid="export.full.section"
          locked={!canFull}
          lockedHint={t("export.full.locked")}
          timeZone={timeZone}
        />
        <PeopleMatrixCard locked={!canFull} />
      </div>
    </div>
  );
}
