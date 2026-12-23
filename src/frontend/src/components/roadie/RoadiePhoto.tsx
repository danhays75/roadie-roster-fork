import type { RoadieId } from "@/backend";
import { useRoadieTilePhoto } from "@/hooks/useQueries";
import { cn } from "@/lib/utils";
import { ImageIcon } from "lucide-react";

/**
 * A roadie's photo, loaded lazily and in batches by id. The thumbnail is
 * fetched once per roadie (React Query caches it under the id) and shown as a
 * data URL; a roadie with no thumbnail falls back to the full photo, and one
 * with neither shows the placeholder icon, never a broken image. The returned
 * ref is attached to the photo frame so the thumbnail loads only once the frame
 * is on or near the screen.
 */
export function RoadiePhoto({
  id,
  name,
  demoPhotoUrl,
  className,
  iconClassName,
  ocid,
  fallback,
}: {
  id: RoadieId;
  name: string;
  /**
   * A demo-only photo URL. Used only when the roadie has no stored photo, so a
   * real upload always wins. Demo URLs never touch real records.
   */
  demoPhotoUrl?: string;
  className?: string;
  iconClassName?: string;
  ocid?: string;
  /** Shown instead of the default icon when the roadie has no photo. */
  fallback?: React.ReactNode;
}) {
  const { src, observeRef } = useRoadieTilePhoto(id, demoPhotoUrl);

  return (
    <span
      ref={observeRef}
      data-ocid={ocid}
      className={cn(
        "flex items-center justify-center overflow-hidden rounded-full border-2 border-primary bg-muted",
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
        (fallback ?? (
          <ImageIcon
            className={cn("h-6 w-6 text-muted-foreground", iconClassName)}
            aria-hidden="true"
          />
        ))
      )}
    </span>
  );
}
