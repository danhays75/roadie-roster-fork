import type { PhotoRef } from "@/backend";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { useI18n } from "@/hooks/useI18n";
import {
  cropImageToSquare,
  fileToRef,
  loadImage,
  refToDataUrl,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCamera } from "@caffeineai/camera";
import { Camera, RefreshCw, RotateCcw, Upload } from "lucide-react";
import {
  type PointerEvent as ReactPointerEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

/** The zoom range the slider and pinch gesture share. */
const MIN_ZOOM = 1;
const MAX_ZOOM = 4;
/** The on-screen crop frame edge, in CSS pixels. */
const FRAME = 288;

/**
 * The copy keys the crop dialog renders. A caller may override any of them so
 * the same tool speaks the caller's own vocabulary (the kiosk passes its own
 * dictionary); every key falls back to the shared `photo.crop.*` copy.
 */
export type PhotoCropLabels = Partial<Record<PhotoCropLabelKey, string>>;

export type PhotoCropLabelKey =
  | "title"
  | "body"
  | "zoom"
  | "reset"
  | "cancel"
  | "save"
  | "saving"
  | "retake"
  | "upload"
  | "guide"
  | "alt"
  | "error"
  | "cameraUnsupported"
  | "cameraStarting"
  | "capture"
  | "switchCamera";

/** Clamp a value into a range. */
function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Read a `File` into a data URL for the crop preview. When the browser can
 * decode the image, it is re-encoded through a canvas so the EXIF orientation
 * is baked into the pixels: the preview, the natural dimensions and the saved
 * crop then all agree, so a sideways phone photo is never cropped sideways.
 * Falls back to the raw data URL when the image cannot be decoded.
 */
async function fileToDataUrl(file: File): Promise<string> {
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the photo"));
    reader.readAsDataURL(file);
  });
  try {
    const image = await loadImage(file);
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.drawImage(image, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.92);
  } catch {
    return raw;
  }
}

/**
 * The shared square photo crop dialog. The photo sits in a square frame with a
 * faint head-and-shoulders guide; a 1x–4x zoom slider, pinch-to-zoom on touch
 * screens and drag-to-move frame the face. Reset, Cancel and Save close the
 * loop, and Retake photo (the kiosk camera) and Upload photo both open the crop
 * tool. Saving renders a 1080×1080 square JPEG and hands its bytes back.
 */
export function PhotoCropDialog({
  open,
  onOpenChange,
  initialFile,
  onSaved,
  saving,
  error,
  labels,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The photo to crop, or null to start on the camera/upload chooser. */
  initialFile: File | null;
  onSaved: (photo: PhotoRef) => void;
  saving?: boolean;
  error?: boolean;
  /** Optional copy overrides; each key falls back to the shared crop copy. */
  labels?: PhotoCropLabels;
}) {
  const { t } = useI18n();
  const label = (key: PhotoCropLabelKey): string =>
    labels?.[key] ?? t(`photo.crop.${key}`);
  const [file, setFile] = useState<File | null>(initialFile);
  const [src, setSrc] = useState<string | null>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(MIN_ZOOM);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rendering, setRendering] = useState(false);
  const dragRef = useRef<{
    x: number;
    y: number;
    ox: number;
    oy: number;
  } | null>(null);
  const pinchRef = useRef<{ distance: number; zoom: number } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    isActive,
    isSupported,
    isLoading: cameraLoading,
    startCamera,
    stopCamera,
    capturePhoto,
    switchCamera,
    videoRef,
    canvasRef,
  } = useCamera({ facingMode: "user", width: 1440, height: 1440 });

  // Reset the working state whenever the dialog opens with a new photo.
  useEffect(() => {
    if (!open) return;
    setFile(initialFile);
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
    setNatural(null);
  }, [open, initialFile]);

  // Derive the preview data URL once per file.
  useEffect(() => {
    if (!file) {
      setSrc(null);
      return;
    }
    let active = true;
    void fileToDataUrl(file).then((url) => {
      if (active) setSrc(url);
    });
    return () => {
      active = false;
    };
  }, [file]);

  // Start the camera only while the chooser is showing (no photo yet).
  useEffect(() => {
    if (open && !file && isSupported) void startCamera();
    return () => {
      void stopCamera();
    };
  }, [open, file, isSupported, startCamera, stopCamera]);

  // The base scale that fits the image inside the frame at 1x zoom.
  const baseScale = useMemo(() => {
    if (!natural) return 1;
    return FRAME / Math.min(natural.w, natural.h);
  }, [natural]);

  // Clamp the drag offset so the image always covers the frame.
  const clampOffset = (next: { x: number; y: number }, atZoom: number) => {
    if (!natural) return next;
    const scale = baseScale * atZoom;
    const maxX = Math.max(0, (natural.w * scale - FRAME) / 2);
    const maxY = Math.max(0, (natural.h * scale - FRAME) / 2);
    return {
      x: clamp(next.x, -maxX, maxX),
      y: clamp(next.y, -maxY, maxY),
    };
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!natural) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = {
      x: event.clientX,
      y: event.clientY,
      ox: offset.x,
      oy: offset.y,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    const next = {
      x: drag.ox + (event.clientX - drag.x),
      y: drag.oy + (event.clientY - drag.y),
    };
    setOffset(clampOffset(next, zoom));
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  // Pinch-to-zoom on touch screens: track two pointers' distance.
  const pointers = useRef(new Map<number, { x: number; y: number }>());

  const handleTouchStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinchRef.current = {
        distance: Math.hypot(a.x - b.x, a.y - b.y),
        zoom,
      };
    }
  };

  const handleTouchMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const pinch = pinchRef.current;
    if (pinch && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const nextZoom = clamp(
        pinch.zoom * (distance / pinch.distance),
        MIN_ZOOM,
        MAX_ZOOM,
      );
      setZoom(nextZoom);
      setOffset((current) => clampOffset(current, nextZoom));
    }
  };

  const handleTouchEnd = (event: ReactPointerEvent<HTMLDivElement>) => {
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
  };

  const handleZoom = (next: number) => {
    setZoom(next);
    setOffset((current) => clampOffset(current, next));
  };

  const handleReset = () => {
    setZoom(MIN_ZOOM);
    setOffset({ x: 0, y: 0 });
  };

  const handleCapture = async () => {
    const captured = await capturePhoto();
    if (captured) {
      setFile(captured);
      setZoom(MIN_ZOOM);
      setOffset({ x: 0, y: 0 });
    }
  };

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const picked = event.target.files?.[0];
    if (picked) {
      setFile(picked);
      setZoom(MIN_ZOOM);
      setOffset({ x: 0, y: 0 });
    }
    event.target.value = "";
  };

  const handleSave = async () => {
    if (!file || !natural) return;
    setRendering(true);
    try {
      // Map the on-screen frame back into the image's natural pixel space.
      const scale = baseScale * zoom;
      const size = FRAME / scale;
      const centerX = natural.w / 2 - offset.x / scale;
      const centerY = natural.h / 2 - offset.y / scale;
      const x = clamp(centerX - size / 2, 0, natural.w - size);
      const y = clamp(centerY - size / 2, 0, natural.h - size);
      const cropped = await cropImageToSquare(file, { x, y, size });
      const ref = await fileToRef(cropped);
      onSaved(ref);
    } finally {
      setRendering(false);
    }
  };

  const busy = saving || rendering;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-ocid="photo.crop.dialog"
        className="max-h-[92dvh] w-[calc(100vw-2rem)] max-w-md overflow-y-auto p-5"
      >
        <DialogTitle className="font-display text-lg font-bold uppercase tracking-tight">
          {label("title")}
        </DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">
          {label("body")}
        </DialogDescription>

        {src ? (
          <div className="space-y-4">
            <div
              data-ocid="photo.crop.canvas_target"
              className="relative mx-auto touch-none overflow-hidden rounded-lg border border-border bg-secondary select-none"
              style={{ width: FRAME, height: FRAME }}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onPointerDownCapture={handleTouchStart}
              onPointerMoveCapture={handleTouchMove}
              onPointerUpCapture={handleTouchEnd}
              onPointerCancelCapture={handleTouchEnd}
            >
              <img
                src={src}
                alt={label("alt")}
                draggable={false}
                onLoad={(event) =>
                  setNatural({
                    w: event.currentTarget.naturalWidth,
                    h: event.currentTarget.naturalHeight,
                  })
                }
                className="pointer-events-none absolute top-1/2 left-1/2 max-w-none origin-center"
                style={{
                  transform: `translate(-50%, -50%) translate(${offset.x}px, ${offset.y}px) scale(${baseScale * zoom})`,
                }}
              />
              {/* Faint head-and-shoulders guide. */}
              <svg
                aria-hidden="true"
                viewBox="0 0 100 100"
                className="pointer-events-none absolute inset-0 h-full w-full"
              >
                <title>{label("guide")}</title>
                <ellipse
                  cx="50"
                  cy="40"
                  rx="17"
                  ry="21"
                  fill="none"
                  stroke="white"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
                <path
                  d="M22 92 C22 70 34 62 50 62 C66 62 78 70 78 92"
                  fill="none"
                  stroke="white"
                  strokeOpacity="0.55"
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                />
              </svg>
            </div>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-xs font-medium text-muted-foreground">
                <span>{label("zoom")}</span>
                <span>{zoom.toFixed(1)}x</span>
              </span>
              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step={0.1}
                value={zoom}
                aria-label={label("zoom")}
                data-ocid="photo.crop.zoom_input"
                onChange={(event) => handleZoom(Number(event.target.value))}
                className="touch-target w-full accent-primary"
              />
            </label>

            {error && (
              <p
                role="alert"
                data-ocid="photo.crop.error_state"
                className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-sm text-destructive"
              >
                {label("error")}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <Button
                type="button"
                variant="ghost"
                data-ocid="photo.crop.reset_button"
                onClick={handleReset}
                className="touch-target rounded-full"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                {label("reset")}
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  data-ocid="photo.crop.cancel_button"
                  onClick={() => onOpenChange(false)}
                  className="touch-target rounded-full"
                >
                  {label("cancel")}
                </Button>
                <Button
                  type="button"
                  data-ocid="photo.crop.save_button"
                  onClick={() => void handleSave()}
                  disabled={busy || !natural}
                  className="touch-target rounded-full font-display uppercase tracking-wider"
                >
                  {busy ? label("saving") : label("save")}
                </Button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 border-t border-border pt-3">
              <Button
                type="button"
                variant="outline"
                data-ocid="photo.crop.retake_button"
                onClick={() => setFile(null)}
                className="touch-target rounded-full"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {label("retake")}
              </Button>
              <Button
                type="button"
                variant="outline"
                data-ocid="photo.crop.upload_button"
                onClick={() => fileInputRef.current?.click()}
                className="touch-target rounded-full"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {label("upload")}
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="relative mx-auto aspect-square w-full max-w-sm overflow-hidden rounded-lg border border-border bg-secondary">
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!isActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-secondary/90 p-6 text-center text-secondary-foreground">
                  <Camera className="h-8 w-8" aria-hidden="true" />
                  <p className="text-sm">
                    {isSupported === false
                      ? label("cameraUnsupported")
                      : label("cameraStarting")}
                  </p>
                </div>
              )}
              <canvas ref={canvasRef} className="hidden" />
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                data-ocid="photo.crop.capture_button"
                onClick={() => void handleCapture()}
                disabled={!isActive || cameraLoading}
                className="touch-target rounded-full font-display uppercase tracking-wider"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                {label("capture")}
              </Button>
              {isSupported && (
                <Button
                  type="button"
                  variant="outline"
                  data-ocid="photo.crop.switch_button"
                  onClick={() => void switchCamera()}
                  disabled={!isActive || cameraLoading}
                  className="touch-target rounded-full"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {label("switchCamera")}
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                data-ocid="photo.crop.upload_button"
                onClick={() => fileInputRef.current?.click()}
                className="touch-target rounded-full"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {label("upload")}
              </Button>
              <Button
                type="button"
                variant="ghost"
                data-ocid="photo.crop.cancel_button"
                onClick={() => onOpenChange(false)}
                className="touch-target rounded-full"
              >
                {label("cancel")}
              </Button>
            </div>
          </div>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleUpload}
        />
      </DialogContent>
    </Dialog>
  );
}
