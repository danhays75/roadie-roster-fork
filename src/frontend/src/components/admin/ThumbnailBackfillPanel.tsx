import {
  type LeaderSummary,
  type PhotoRef,
  type SignupId,
  createActor,
} from "@/backend";
import { AdminSection } from "@/components/admin/FormField";
import { Button } from "@/components/ui/button";
import { canAdmin, useAccessState } from "@/hooks/useAccess";
import { useI18n } from "@/hooks/useI18n";
import {
  useDemoState,
  useSetLeaderThumbnail,
  useSetRoadieThumbnail,
  useSetSignupThumbnail,
} from "@/hooks/useQueries";
import { fileToRef, makeThumbnail } from "@/lib/format";
import { useActor } from "@caffeineai/core-infrastructure";
import { ImageDown, Loader2 } from "lucide-react";
import { useState } from "react";

/** The most roadie ids one `getThumbnails` call may carry. */
const THUMBNAIL_BATCH_SIZE = 30;

/**
 * Re-encode a stored photo ref into the small square JPEG thumbnail ref the
 * list tiles and cards load. Mirrors the thumbnail the photo save writes, so a
 * backfilled thumbnail is identical to one made at upload time.
 */
async function thumbnailFromPhoto(photo: PhotoRef): Promise<PhotoRef> {
  const buffer = photo.buffer.slice(
    photo.byteOffset,
    photo.byteOffset + photo.byteLength,
  ) as ArrayBuffer;
  const file = new File([buffer], "photo.jpg", { type: "image/jpeg" });
  return fileToRef(await makeThumbnail(file));
}

/** How far the current run has got through the records it found. */
interface BackfillProgress {
  processed: number;
  total: number;
}

/**
 * Admin and Managing Partner only: make a small square thumbnail for every
 * roadie, pending sign-up and leader that has a cropped photo but no thumbnail
 * yet. The list queries strip photo and thumbnail bytes, so the run reads the
 * thumbnail presence in batches, fetches each missing record's photo, renders
 * the thumbnail in the browser and saves it through `setRoadieThumbnail` /
 * `setSignupThumbnail` / `setLeaderThumbnail`. Progress and the number made are
 * shown as it works.
 */
export function ThumbnailBackfillPanel() {
  const { t } = useI18n();
  const access = useAccessState();
  const demo = useDemoState();
  const { actor } = useActor(createActor);
  const setRoadieThumbnail = useSetRoadieThumbnail();
  const setSignupThumbnail = useSetSignupThumbnail();
  const setLeaderThumbnail = useSetLeaderThumbnail();

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<BackfillProgress | null>(null);
  const [made, setMade] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);

  const isAdmin = access.kind === "granted" && canAdmin(access.grant.role);
  // Thumbnails are real record data and demo roadies use illustrated avatars
  // with no photo bytes, so the action is hidden while demo mode is on.
  if (!isAdmin || demo.data?.enabled) return null;

  const run = async () => {
    if (!actor || running) return;
    setRunning(true);
    setMade(null);
    setFailed(false);
    setProgress(null);
    try {
      const [roadies, signups, leaders] = await Promise.all([
        actor.listRoadies(),
        actor.listPendingSignups(),
        actor.listLeaders(),
      ]);

      // Which roadies already have a thumbnail? One batched read per 30 ids.
      const roadieIds = roadies.map((roadie) => roadie.id);
      const withThumbnail = new Set<string>();
      for (let i = 0; i < roadieIds.length; i += THUMBNAIL_BATCH_SIZE) {
        const pairs = await actor.getThumbnails(
          roadieIds.slice(i, i + THUMBNAIL_BATCH_SIZE),
        );
        for (const [id, ref] of pairs) {
          if (ref) withThumbnail.add(id.toString());
        }
      }
      const missingRoadies = roadieIds.filter(
        (id) => !withThumbnail.has(id.toString()),
      );

      const missingSignups: SignupId[] = [];
      for (const signup of signups) {
        const ref = await actor.getSignupThumbnail(signup.id);
        if (!ref) missingSignups.push(signup.id);
      }

      // Leaders carry their full profile photo on the list, so a leader with a
      // photo but no stored thumbnail is a candidate. The thumbnail presence is
      // read by principal.
      const missingLeaders: LeaderSummary[] = [];
      for (const leader of leaders) {
        if (!leader.staffProfile?.photo) continue;
        const ref = await actor.getLeaderThumbnail(leader.principal);
        if (!ref) missingLeaders.push(leader);
      }

      const total =
        missingRoadies.length + missingSignups.length + missingLeaders.length;
      setProgress({ processed: 0, total });
      if (total === 0) {
        setMade(0);
        return;
      }

      let created = 0;
      let errors = 0;
      let processed = 0;
      const step = () => {
        processed += 1;
        setProgress({ processed, total });
      };

      for (const id of missingRoadies) {
        try {
          const photo = await actor.getPhoto(id);
          if (photo) {
            await setRoadieThumbnail.mutateAsync({
              id,
              thumbnail: await thumbnailFromPhoto(photo),
            });
            created += 1;
          }
        } catch {
          errors += 1;
        }
        step();
      }

      for (const id of missingSignups) {
        try {
          const photo = await actor.getSignupPhoto(id);
          if (photo) {
            await setSignupThumbnail.mutateAsync({
              id,
              thumbnail: await thumbnailFromPhoto(photo),
            });
            created += 1;
          }
        } catch {
          errors += 1;
        }
        step();
      }

      for (const leader of missingLeaders) {
        try {
          const photo = leader.staffProfile?.photo;
          if (photo) {
            await setLeaderThumbnail.mutateAsync({
              principal: leader.principal,
              thumbnail: await thumbnailFromPhoto(photo),
            });
            created += 1;
          }
        } catch {
          errors += 1;
        }
        step();
      }

      // A run that saved nothing but hit errors is a failure, not an empty
      // result; a partial run still reports what it made.
      if (created === 0 && errors > 0) setFailed(true);
      else setMade(created);
    } catch {
      setFailed(true);
    } finally {
      setRunning(false);
    }
  };

  const pct =
    progress && progress.total > 0
      ? Math.round((progress.processed / progress.total) * 100)
      : 0;

  return (
    <AdminSection
      title={t("admin.thumbnails.title")}
      description={t("admin.thumbnails.body")}
      ocid="admin.thumbnails.section"
    >
      <div className="flex flex-col gap-3">
        <Button
          type="button"
          className="touch-target w-fit"
          data-ocid="admin.thumbnails.make_button"
          onClick={() => void run()}
          disabled={running || !actor}
        >
          {running ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <ImageDown className="mr-2 h-4 w-4" aria-hidden="true" />
          )}
          {running
            ? t("admin.thumbnails.making")
            : t("admin.thumbnails.makeMissing")}
        </Button>

        {running && progress && progress.total > 0 && (
          <div className="space-y-1.5" data-ocid="admin.thumbnails.progress">
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-muted"
              role="progressbar"
              tabIndex={0}
              aria-valuenow={pct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={t("admin.thumbnails.making")}
            >
              <span
                className="block h-full rounded-full bg-primary transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="font-display text-xs font-semibold uppercase tracking-widest tabular-nums text-muted-foreground">
              {progress.processed} / {progress.total}
            </p>
          </div>
        )}

        {!running && made !== null && (
          <p
            className="text-sm font-medium text-accent"
            data-ocid={
              made > 0
                ? "admin.thumbnails.success_state"
                : "admin.thumbnails.empty_state"
            }
            aria-live="polite"
          >
            {made > 0
              ? t("admin.thumbnails.done", { count: made })
              : t("admin.thumbnails.none")}
          </p>
        )}

        {!running && failed && (
          <p
            className="text-sm font-medium text-destructive"
            data-ocid="admin.thumbnails.error_state"
            role="alert"
          >
            {t("admin.thumbnails.error")}
          </p>
        )}
      </div>
    </AdminSection>
  );
}
