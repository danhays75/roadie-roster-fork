import type { PageVisitView, SessionFilter, SessionView } from "@/backend";
import { createActor } from "@/backend";
import { PageHeader } from "@/components/PageHeader";
import { EmptyState, ErrorState, LoadingState } from "@/components/States";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useI18n } from "@/hooks/useI18n";
import {
  useActivityOnlineNow,
  useActivitySessionPageVisits,
  useActivitySessions,
  useExportActivitySessionsCsv,
} from "@/hooks/useQueries";
import { buildCsv, downloadCsv } from "@/lib/csv";
import { inputValueToDateOnly, roleLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useActor } from "@caffeineai/core-infrastructure";
import { ChevronLeft, ChevronRight, Download, X } from "lucide-react";
import { useMemo, useState } from "react";

const PAGE_SIZE = 20;

/** Format a nanosecond duration as "1h 04m" / "12m 30s" / "45s". */
function formatDuration(ns: bigint): string {
  const totalSeconds = Number(ns / 1_000_000_000n);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return `${hours}h ${String(minutes).padStart(2, "0")}m`;
  if (minutes > 0) return `${minutes}m ${String(seconds).padStart(2, "0")}s`;
  return `${seconds}s`;
}

function formatWhen(timestamp: bigint): string {
  const date = new Date(Number(timestamp / 1_000_000n));
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** A session's page visits, loaded on demand when its row is opened. */
function SessionDetail({ session }: { session: SessionView }) {
  const { t } = useI18n();
  const visits = useActivitySessionPageVisits(session.id);

  if (visits.isLoading) {
    return (
      <LoadingState
        label={t("activity.loading")}
        ocid="activity.detail.loading_state"
      />
    );
  }
  if (visits.isError) {
    return (
      <ErrorState
        title={t("activity.error.title")}
        message={t("activity.error.body")}
        onRetry={() => void visits.refetch()}
        ocid="activity.detail.error_state"
      />
    );
  }
  const rows = visits.data ?? [];
  if (rows.length === 0) {
    return (
      <EmptyState
        title={t("activity.detail.empty")}
        ocid="activity.detail.empty_state"
      />
    );
  }
  return (
    <ul className="divide-y divide-border" data-ocid="activity.detail.list">
      {rows.map((visit, index) => {
        const pageKey = `activity.page.${visit.pageName}`;
        const pageLabel = t(pageKey);
        return (
          <li
            key={visit.id.toString()}
            data-ocid={`activity.detail.item.${index + 1}`}
            className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"
          >
            <span className="min-w-0">
              <span className="font-medium text-foreground">
                {pageLabel === pageKey ? visit.pageName : pageLabel}
              </span>
              {visit.recordLabel && (
                <span className="ml-2 text-muted-foreground">
                  {visit.recordLabel}
                </span>
              )}
            </span>
            <span className="text-muted-foreground">
              {formatWhen(visit.startedAt)} · {formatDuration(visit.durationNs)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

export default function ActivityLogPage() {
  const { t } = useI18n();
  const { actor } = useActor(createActor);
  const [person, setPerson] = useState("");
  const [role, setRole] = useState("");
  const [fromDay, setFromDay] = useState("");
  const [toDay, setToDay] = useState("");
  const [offset, setOffset] = useState(0);
  const [openId, setOpenId] = useState<string | null>(null);

  const online = useActivityOnlineNow();
  const sessions = useActivitySessions(
    { person, role, fromDay, toDay },
    offset,
  );
  const exportCsv = useExportActivitySessionsCsv();

  const total = Number(sessions.data?.total ?? 0n);
  const rows = sessions.data?.sessions ?? [];
  const hasFilters = !!(person || role || fromDay || toDay);

  const roleOptions = useMemo(
    () => [
      "admin",
      "managingPartner",
      "storeManager",
      "trainingManager",
      "kitchenManager",
      "serviceManager",
      "leadership",
      "visitingManager",
      "trainer",
      "kiosk",
      "integration",
    ],
    [],
  );

  const resetFilters = () => {
    setPerson("");
    setRole("");
    setFromDay("");
    setToDay("");
    setOffset(0);
  };

  const onDownload = () => {
    const filter: SessionFilter = {
      role: role ? (role as SessionFilter["role"]) : undefined,
      fromDay: fromDay
        ? (inputValueToDateOnly(fromDay) ?? undefined)
        : undefined,
      toDay: toDay ? (inputValueToDateOnly(toDay) ?? undefined) : undefined,
    };
    void exportCsv.mutateAsync(filter).then(async (csvRows) => {
      // The backend CSV rows are session-level only; join each session's page
      // views (page name, record, time on page) so the export includes every
      // page viewed with its time.
      const visitsBySession = await Promise.all(
        csvRows.map(async (row) => {
          const session = rows.find(
            (candidate) =>
              candidate.displayName === row.displayName &&
              candidate.signedInAt === row.signedInAt,
          );
          if (!session) return [] as PageVisitView[];
          return actor
            ? actor.listActivitySessionPageVisits(session.id)
            : ([] as PageVisitView[]);
        }),
      );
      const headers = [
        t("activity.csv.person"),
        t("activity.csv.role"),
        t("activity.csv.signedIn"),
        t("activity.csv.signedOut"),
        t("activity.csv.total"),
        t("activity.csv.pages"),
        t("activity.csv.pageName"),
        t("activity.csv.pageRecord"),
        t("activity.csv.pageStarted"),
        t("activity.csv.pageDuration"),
      ];
      const body: string[][] = [];
      csvRows.forEach((row, index) => {
        const sessionCells = [
          row.displayName,
          roleLabel(row.role),
          formatWhen(row.signedInAt),
          row.signedOutAt !== undefined ? formatWhen(row.signedOutAt) : "",
          formatDuration(row.totalDurationNs),
          row.pageCount.toString(),
        ];
        const visits = visitsBySession[index] ?? [];
        if (visits.length === 0) {
          body.push([...sessionCells, "", "", "", ""]);
          return;
        }
        for (const visit of visits) {
          const pageKey = `activity.page.${visit.pageName}`;
          const pageLabel = t(pageKey);
          body.push([
            ...sessionCells,
            pageLabel === pageKey ? visit.pageName : pageLabel,
            visit.recordLabel ?? "",
            formatWhen(visit.startedAt),
            formatDuration(visit.durationNs),
          ]);
        }
      });
      downloadCsv(buildCsv(headers, body), "activity-log.csv");
    });
  };

  return (
    <div className="space-y-6" data-ocid="activity.page">
      <PageHeader
        title={t("activity.title")}
        subtitle={t("activity.subtitle")}
        action={
          <Button
            type="button"
            className="touch-target"
            data-ocid="activity.download_button"
            onClick={onDownload}
            disabled={exportCsv.isPending}
          >
            <Download className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("activity.download")}
          </Button>
        }
      />

      {/* Who is online now */}
      <section className="rounded-lg border border-border bg-card p-4 md:p-5">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-foreground">
          {t("activity.online.title")}
        </h2>
        <div className="mt-3">
          {online.isLoading ? (
            <LoadingState
              label={t("activity.loading")}
              ocid="activity.online.loading_state"
            />
          ) : online.isError ? (
            <ErrorState
              title={t("activity.error.title")}
              message={t("activity.error.body")}
              onRetry={() => void online.refetch()}
              ocid="activity.online.error_state"
            />
          ) : (online.data ?? []).length === 0 ? (
            <EmptyState
              title={t("activity.online.empty")}
              ocid="activity.online.empty_state"
            />
          ) : (
            <ul
              className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3"
              data-ocid="activity.online.list"
            >
              {(online.data ?? []).map((user, index) => (
                <li
                  key={user.principal.toText()}
                  data-ocid={`activity.online.item.${index + 1}`}
                  className="flex items-center justify-between gap-2 rounded-md border border-border bg-background px-3 py-2"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium text-foreground">
                      {user.displayName}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {roleLabel(user.role)}
                    </span>
                  </span>
                  <span className="shrink-0 rounded-full bg-success/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-success">
                    {t("activity.online.badge")}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Filters */}
      <section className="rounded-lg border border-border bg-card p-4 md:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-1.5">
            <Label htmlFor="activity-person">
              {t("activity.filter.person")}
            </Label>
            <Input
              id="activity-person"
              value={person}
              data-ocid="activity.filter.person_input"
              className="touch-target"
              placeholder={t("activity.filter.personPlaceholder")}
              onChange={(event) => {
                setPerson(event.target.value);
                setOffset(0);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-role">{t("activity.filter.role")}</Label>
            <select
              id="activity-role"
              value={role}
              data-ocid="activity.filter.role_select"
              className="touch-target w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground"
              onChange={(event) => {
                setRole(event.target.value);
                setOffset(0);
              }}
            >
              <option value="">{t("activity.filter.allRoles")}</option>
              {roleOptions.map((value) => (
                <option key={value} value={value}>
                  {roleLabel(value)}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-from">{t("activity.filter.from")}</Label>
            <Input
              id="activity-from"
              type="date"
              value={fromDay}
              data-ocid="activity.filter.from_input"
              className="touch-target"
              onChange={(event) => {
                setFromDay(event.target.value);
                setOffset(0);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="activity-to">{t("activity.filter.to")}</Label>
            <Input
              id="activity-to"
              type="date"
              value={toDay}
              data-ocid="activity.filter.to_input"
              className="touch-target"
              onChange={(event) => {
                setToDay(event.target.value);
                setOffset(0);
              }}
            />
          </div>
        </div>
        {hasFilters && (
          <Button
            type="button"
            variant="ghost"
            className="touch-target mt-3"
            data-ocid="activity.filter.clear_button"
            onClick={resetFilters}
          >
            <X className="mr-2 h-4 w-4" aria-hidden="true" />
            {t("activity.filter.clear")}
          </Button>
        )}
      </section>

      {/* Sessions list */}
      <section className="rounded-lg border border-border bg-card p-4 md:p-5">
        <h2 className="font-display text-lg font-semibold uppercase tracking-wide text-foreground">
          {t("activity.sessions.title")}
        </h2>
        <div className="mt-3">
          {sessions.isLoading ? (
            <LoadingState
              label={t("activity.loading")}
              ocid="activity.sessions.loading_state"
            />
          ) : sessions.isError ? (
            <ErrorState
              title={t("activity.error.title")}
              message={t("activity.error.body")}
              onRetry={() => void sessions.refetch()}
              ocid="activity.sessions.error_state"
            />
          ) : rows.length === 0 ? (
            <EmptyState
              title={t("activity.sessions.empty")}
              ocid="activity.sessions.empty_state"
            />
          ) : (
            <ul
              className="divide-y divide-border"
              data-ocid="activity.sessions.list"
            >
              {rows.map((session, index) => {
                const key = session.id.toString();
                const open = openId === key;
                return (
                  <li
                    key={key}
                    data-ocid={`activity.sessions.item.${index + 1}`}
                  >
                    <button
                      type="button"
                      aria-expanded={open}
                      data-ocid={`activity.sessions.row.${index + 1}`}
                      onClick={() => setOpenId(open ? null : key)}
                      className={cn(
                        "touch-target flex w-full flex-wrap items-center justify-between gap-x-4 gap-y-1 rounded-md px-2 py-3 text-left transition-colors hover:bg-muted",
                        open && "bg-muted",
                      )}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-medium text-foreground">
                          {session.displayName}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {roleLabel(session.role)}
                        </span>
                      </span>
                      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                        <span>
                          {t("activity.sessions.signedIn")}:{" "}
                          {formatWhen(session.signedInAt)}
                        </span>
                        <span>
                          {t("activity.sessions.signedOut")}:{" "}
                          {session.signedOutAt !== undefined
                            ? formatWhen(session.signedOutAt)
                            : t("activity.sessions.stillOpen")}
                        </span>
                        <span className="font-medium text-foreground">
                          {formatDuration(session.totalDurationNs)}
                        </span>
                        <span>
                          {t("activity.sessions.pages", {
                            count: Number(session.pageCount),
                          })}
                        </span>
                      </span>
                    </button>
                    {open && (
                      <div className="px-2 pb-3">
                        <SessionDetail session={session} />
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {total > PAGE_SIZE && (
          <div className="mt-4 flex items-center justify-between gap-2">
            <Button
              type="button"
              variant="outline"
              className="touch-target"
              data-ocid="activity.pagination_prev"
              disabled={offset === 0}
              onClick={() =>
                setOffset((current) => Math.max(0, current - PAGE_SIZE))
              }
            >
              <ChevronLeft className="mr-1 h-4 w-4" aria-hidden="true" />
              {t("activity.pagination.prev")}
            </Button>
            <span className="text-sm text-muted-foreground">
              {t("activity.pagination.status", {
                from: offset + 1,
                to: Math.min(offset + PAGE_SIZE, total),
                total,
              })}
            </span>
            <Button
              type="button"
              variant="outline"
              className="touch-target"
              data-ocid="activity.pagination_next"
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset((current) => current + PAGE_SIZE)}
            >
              {t("activity.pagination.next")}
              <ChevronRight className="ml-1 h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
