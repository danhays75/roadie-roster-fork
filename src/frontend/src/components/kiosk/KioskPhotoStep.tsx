import { KioskField } from "@/components/kiosk/KioskField";
import { useKioskCopy } from "@/components/kiosk/copy";
import {
  PhotoCropDialog,
  type PhotoCropLabels,
} from "@/components/roadie/PhotoCropDialog";
import { Button } from "@/components/ui/button";
import {
  MAX_PHOTO_BYTES,
  PHOTO_ACCEPT,
  isAcceptedPhoto,
  shrinkOriginalPhoto,
} from "@/lib/format";
import { useCamera } from "@caffeineai/camera";
import { Camera, ImageUp, RefreshCw, RotateCcw, Trash2 } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

/** Read a `File` into a data URL for previewing without a storage round trip. */
function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read the photo"));
    reader.readAsDataURL(file);
  });
}

/** The photo the kiosk keeps: the cropped square plus the shrunk original. */
export interface KioskPhoto {
  /** The 1080×1080 square the roadie framed in the crop tool. */
  cropped: File;
  /** The uncropped photo, shrunk to at most 1440 on its longest side. */
  original: File;
}

/**
 * Photo step: two side-by-side choices. "Take photo" runs the live device
 * camera with capture, retake and switch; "Upload from phone" opens a normal
 * image picker (no capture attribute) so the phone offers its library. Either
 * path opens the shared square crop tool, and the result is saved as a
 * 1080×1080 square plus the shrunk original.
 */
export function KioskPhotoStep({
  photo,
  onCapture,
  onClear,
  requiredError,
  shrinkError,
}: {
  photo: KioskPhoto | null;
  onCapture: (photo: KioskPhoto) => void;
  onClear: () => void;
  requiredError?: string;
  /** Shown when the browser could not shrink the photo; asks for a retake. */
  shrinkError?: string;
}) {
  const t = useKioskCopy();
  const {
    isActive,
    isSupported,
    error,
    isLoading,
    currentFacingMode,
    startCamera,
    stopCamera,
    capturePhoto,
    switchCamera,
    retry,
    videoRef,
    canvasRef,
  } = useCamera({ facingMode: "user", width: 1440, height: 1440 });

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [cropSaving, setCropSaving] = useState(false);
  const [cropError, setCropError] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // The preview data URL is derived once per saved photo and memoized, so a
  // re-render never re-reads the file.
  const previewDataUrl = useMemo(() => photo?.cropped ?? null, [photo]);

  useEffect(() => {
    if (!previewDataUrl) {
      setPreviewUrl(null);
      return;
    }
    let active = true;
    void fileToDataUrl(previewDataUrl).then((url) => {
      if (active) setPreviewUrl(url);
    });
    return () => {
      active = false;
    };
  }, [previewDataUrl]);

  useEffect(() => {
    if (isSupported) void startCamera();
    return () => {
      void stopCamera();
    };
  }, [isSupported, startCamera, stopCamera]);

  /** Open the crop tool on a chosen file, clearing any earlier upload error. */
  const openCrop = (file: File) => {
    setUploadError(null);
    setCropError(false);
    setCropFile(file);
    setCropOpen(true);
  };

  const handleCapture = async () => {
    const file = await capturePhoto();
    if (file) openCrop(file);
  };

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!isAcceptedPhoto(file)) {
      setUploadError(t("photo.unreadable"));
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setUploadError(t("photo.tooLarge"));
      return;
    }
    openCrop(file);
  };

  const handleCropSaved = async (croppedRef: Uint8Array) => {
    if (!cropFile) return;
    setCropSaving(true);
    setCropError(false);
    try {
      const cropped = new File(
        [croppedRef.buffer.slice(0, croppedRef.byteLength) as ArrayBuffer],
        "photo-square.jpg",
        { type: "image/jpeg" },
      );
      const original = await shrinkOriginalPhoto(cropFile);
      onCapture({ cropped, original });
      setCropOpen(false);
    } catch {
      setCropError(true);
    } finally {
      setCropSaving(false);
    }
  };

  const cropLabels: PhotoCropLabels = {
    title: t("photo.crop.title"),
    body: t("photo.crop.body"),
    zoom: t("photo.crop.zoom"),
    reset: t("photo.crop.reset"),
    cancel: t("photo.crop.cancel"),
    save: t("photo.crop.save"),
    saving: t("photo.crop.saving"),
    retake: t("photo.crop.retake"),
    upload: t("photo.crop.upload"),
    guide: t("photo.crop.guide"),
    alt: t("photo.crop.alt"),
    error: t("photo.crop.error"),
    cameraUnsupported: t("photo.crop.cameraUnsupported"),
    cameraStarting: t("photo.crop.cameraStarting"),
    capture: t("photo.crop.capture"),
    switchCamera: t("photo.crop.switchCamera"),
  };

  return (
    <div className="space-y-5" data-ocid="kiosk.photo_step">
      <div className="space-y-1">
        <h2 className="font-display text-2xl font-bold uppercase tracking-tight">
          {t("photo.title")}
        </h2>
        <p className="text-sm text-muted-foreground">{t("photo.body")}</p>
      </div>

      {requiredError && (
        <p
          role="alert"
          data-ocid="kiosk.photo.required_error_state"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {requiredError}
        </p>
      )}

      {shrinkError && (
        <p
          role="alert"
          data-ocid="kiosk.photo.shrink_error_state"
          className="rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {shrinkError}
        </p>
      )}

      <div className="mx-auto w-full max-w-md">
        <div className="relative aspect-square w-full overflow-hidden rounded-lg border border-border bg-secondary">
          {previewUrl ? (
            <img
              src={previewUrl}
              alt={t("photo.previewAlt")}
              className="h-full w-full object-cover"
            />
          ) : (
            <>
              <video
                ref={videoRef}
                playsInline
                muted
                className="h-full w-full object-cover"
              />
              {!isActive && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-secondary/90 p-6 text-center text-secondary-foreground">
                  <Camera className="h-8 w-8" aria-hidden="true" />
                  <p className="text-sm">
                    {isSupported === false
                      ? t("photo.unsupported")
                      : isLoading
                        ? t("photo.starting")
                        : t("photo.idle")}
                  </p>
                </div>
              )}
            </>
          )}
          <canvas ref={canvasRef} className="hidden" />
        </div>

        {error && !previewUrl && (
          <p
            role="alert"
            data-ocid="kiosk.photo.error_state"
            className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {error.type === "permission"
              ? t("photo.error.permission")
              : t("photo.error.generic")}
          </p>
        )}

        {uploadError && !previewUrl && (
          <p
            role="alert"
            data-ocid="kiosk.photo.upload_error_state"
            className="mt-3 rounded-md border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
          >
            {uploadError}
          </p>
        )}

        {previewUrl ? (
          <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
            <Button
              type="button"
              variant="outline"
              data-ocid="kiosk.photo.retake_button"
              onClick={onClear}
              className="touch-target rounded-full"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              {t("photo.retake")}
            </Button>
          </div>
        ) : (
          <>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Button
                type="button"
                data-ocid="kiosk.photo.capture_button"
                onClick={handleCapture}
                disabled={!isActive || isLoading}
                className="touch-target h-12 rounded-full px-6 font-display uppercase tracking-wider"
              >
                <Camera className="h-5 w-5" aria-hidden="true" />
                {t("photo.capture")}
              </Button>
              <Button
                type="button"
                variant="outline"
                data-ocid="kiosk.photo.upload_button"
                onClick={() => fileInputRef.current?.click()}
                className="touch-target h-12 rounded-full px-6 font-display uppercase tracking-wider"
              >
                <ImageUp className="h-5 w-5" aria-hidden="true" />
                {t("photo.uploadChoice")}
              </Button>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {t("photo.uploadHint")}
            </p>

            <div className="mt-3 flex flex-wrap items-center justify-center gap-3">
              {isSupported && (
                <Button
                  type="button"
                  variant="outline"
                  data-ocid="kiosk.photo.switch_button"
                  onClick={() => void switchCamera()}
                  disabled={!isActive || isLoading}
                  className="touch-target rounded-full"
                >
                  <RefreshCw className="h-4 w-4" aria-hidden="true" />
                  {currentFacingMode === "user"
                    ? t("photo.switchToBack")
                    : t("photo.switchToFront")}
                </Button>
              )}
              {error && (
                <Button
                  type="button"
                  variant="outline"
                  data-ocid="kiosk.photo.retry_button"
                  onClick={() => void retry()}
                  className="touch-target rounded-full"
                >
                  {t("common.retry")}
                </Button>
              )}
            </div>
          </>
        )}

        <input
          ref={fileInputRef}
          type="file"
          accept={PHOTO_ACCEPT}
          className="hidden"
          onChange={handleFile}
        />

        {previewUrl && (
          <div className="mt-3 flex justify-center">
            <Button
              type="button"
              variant="ghost"
              data-ocid="kiosk.photo.remove_button"
              onClick={onClear}
              className="touch-target rounded-full text-destructive hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              {t("photo.remove")}
            </Button>
          </div>
        )}
      </div>

      <KioskField
        id="kiosk-photo-note"
        label={t("photo.noteLabel")}
        hint={t("photo.noteHint")}
      >
        <p className="text-sm text-muted-foreground">
          {photo ? t("photo.ready") : t("photo.notReady")}
        </p>
      </KioskField>

      <PhotoCropDialog
        open={cropOpen}
        onOpenChange={setCropOpen}
        initialFile={cropFile}
        onSaved={(ref) => void handleCropSaved(ref)}
        saving={cropSaving}
        error={cropError}
        labels={cropLabels}
      />
    </div>
  );
}
