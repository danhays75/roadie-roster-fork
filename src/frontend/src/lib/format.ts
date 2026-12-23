import type {
  DateOnly,
  PhotoRef,
  PretendDate,
  SignatureRef,
  StaffProfile,
  Timestamp,
} from "@/backend";
import { DemoShift, RoadieStage } from "@/backend";

/**
 * A stored photo/signature reference is the raw uploaded bytes. Render it as a
 * data URL so an `<img>` can display it without a round trip to storage.
 * Returns null for an empty or missing reference.
 *
 * The bytes may arrive as a `Uint8Array` or, after a Candid round trip, as a
 * plain number array or an object with numeric keys; every shape is normalized
 * to a `Uint8Array` first. The real image type is sniffed from the leading
 * bytes (JPEG, PNG, WebP, GIF) so a JPEG photo is never mislabeled as PNG;
 * `contentType` is only the fallback for bytes that are not a recognized image.
 */
export function refToDataUrl(
  ref: PhotoRef | SignatureRef | undefined | null,
  contentType = "image/png",
): string | null {
  const bytes = toByteArray(ref);
  if (!bytes || bytes.length === 0) return null;
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const type = detectImageMimeType(bytes) ?? contentType;
  return `data:${type};base64,${btoa(binary)}`;
}

/** A stored ref as it may arrive: typed bytes, a number array, or numeric keys. */
type ByteLike =
  | PhotoRef
  | SignatureRef
  | ArrayLike<number>
  | Record<string, number>
  | undefined
  | null;

/**
 * Normalize a stored ref into a `Uint8Array`. Accepts a `Uint8Array`, a plain
 * number array, or an object with numeric keys (as a Candid blob can decode to
 * after a round trip). Returns null for a missing or empty ref.
 */
function toByteArray(ref: ByteLike): Uint8Array | null {
  if (!ref) return null;
  if (ref instanceof Uint8Array) {
    return ref.length === 0 ? null : ref;
  }
  if (Array.isArray(ref)) {
    return ref.length === 0 ? null : Uint8Array.from(ref);
  }
  if (typeof ref === "object") {
    const record = ref as Record<string, number>;
    const keys = Object.keys(record).filter((key) => /^\d+$/.test(key));
    if (keys.length === 0) return null;
    const length = Math.max(...keys.map((key) => Number(key))) + 1;
    const bytes = new Uint8Array(length);
    for (const key of keys) {
      bytes[Number(key)] = record[key] & 0xff;
    }
    return bytes;
  }
  return null;
}

/**
 * Sniff an image's MIME type from its leading bytes: JPEG (`FF D8 FF`), PNG
 * (`89 50 4E 47 0D 0A 1A 0A`), WebP (`RIFF....WEBP`) or GIF (`GIF87a`/`GIF89a`).
 * Returns null when the bytes are not a recognized image.
 */
function detectImageMimeType(bytes: Uint8Array): string | null {
  const startsWith = (signature: number[], offset = 0): boolean =>
    signature.every((value, index) => bytes[offset + index] === value);
  if (startsWith([0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return "image/png";
  }
  if (
    startsWith([0x52, 0x49, 0x46, 0x46]) &&
    startsWith([0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return "image/webp";
  }
  if (startsWith([0x47, 0x49, 0x46, 0x38])) return "image/gif";
  return null;
}

/** Read a browser `File` into the raw bytes the backend stores as a ref. */
export async function fileToRef(file: File): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

/** The longest edge, in pixels, an uploaded photo or signature is scaled to. */
export const MAX_UPLOAD_EDGE = 800;
/** JPEG quality used when re-encoding an upload. */
export const UPLOAD_JPEG_QUALITY = 0.8;
/** The soft size cap, in bytes, an upload is compressed toward. */
export const MAX_UPLOAD_BYTES = 300 * 1024;

/**
 * How long to wait for an image to decode before falling back to the original
 * file. A real browser decodes a small image in a few milliseconds, so this is
 * only a safety net for an undecodable file; keeping it short means a submit
 * never stalls on an image the browser cannot read.
 */
const IMAGE_LOAD_TIMEOUT_MS = 500;

/** Load a `File` into an `HTMLImageElement` for canvas re-encoding. */
export function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    const timer = setTimeout(() => {
      URL.revokeObjectURL(url);
      reject(new Error("Timed out reading the image"));
    }, IMAGE_LOAD_TIMEOUT_MS);
    image.onload = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      clearTimeout(timer);
      URL.revokeObjectURL(url);
      reject(new Error("Could not read the image"));
    };
    image.src = url;
  });
}

/** Draw an image onto a canvas at a scaled size and read it back as a blob. */
function encodeCanvas(
  image: HTMLImageElement,
  width: number,
  height: number,
  quality: number,
): Promise<Blob | null> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.resolve(null);
  ctx.drawImage(image, 0, 0, width, height);
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/jpeg", quality);
  });
}

/**
 * Downscale a photo or signature to at most `MAX_UPLOAD_EDGE` on its longest
 * edge, re-encode it as JPEG at `UPLOAD_JPEG_QUALITY`, and step the quality
 * down until the result fits `MAX_UPLOAD_BYTES`. Falls back to the original
 * file when the browser cannot decode or re-encode it.
 */
export async function resizeImageFile(file: File): Promise<File> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return file;
  }
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const scale = longest > MAX_UPLOAD_EDGE ? MAX_UPLOAD_EDGE / longest : 1;
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));

  let quality = UPLOAD_JPEG_QUALITY;
  let blob = await encodeCanvas(image, width, height, quality);
  while (blob && blob.size > MAX_UPLOAD_BYTES && quality > 0.4) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await encodeCanvas(image, width, height, quality);
  }
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "upload";
  return new File([blob], `${name}.jpg`, { type: "image/jpeg" });
}

/** The longest edge, in pixels, an uncropped original photo is kept at. */
export const ORIGINAL_UPLOAD_EDGE = 1440;
/** The largest photo, in bytes, the kiosk accepts before refusing it. */
export const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

/**
 * The image types the kiosk accepts. HEIC/HEIF are listed so an iPhone offers
 * them; the browser decodes them only where it can, and an undecodable file
 * surfaces the friendly read-failure message.
 */
export const PHOTO_ACCEPT =
  "image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif";

/**
 * Whether a picked file is a photo the kiosk accepts: an image type, or a
 * HEIC/HEIF file whose browser-reported type is empty or generic.
 */
export function isAcceptedPhoto(file: File): boolean {
  if (file.type.startsWith("image/")) return true;
  return /\.(heic|heif)$/i.test(file.name);
}

/**
 * Re-encode a photo as JPEG at `UPLOAD_JPEG_QUALITY` (0.8), scaled so its
 * longest edge is at most `ORIGINAL_UPLOAD_EDGE` (1440). Every original is
 * re-encoded, even one already within the limit, so a phone photo's oversized
 * bytes and EXIF never reach storage. Falls back to the original file when the
 * browser cannot decode or re-encode it.
 */
export async function shrinkOriginalPhoto(file: File): Promise<File> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return file;
  }
  const longest = Math.max(image.naturalWidth, image.naturalHeight);
  const scale =
    longest > ORIGINAL_UPLOAD_EDGE ? ORIGINAL_UPLOAD_EDGE / longest : 1;
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const blob = await encodeCanvas(image, width, height, UPLOAD_JPEG_QUALITY);
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${name}-original.jpg`, { type: "image/jpeg" });
}

/** The square edge, in pixels, a cropped roadie photo is saved at. */
export const CROP_OUTPUT_EDGE = 1080;

/** The source rectangle (in image pixels) and zoom used to crop a photo. */
export interface CropRect {
  /** Left edge of the square crop, in source pixels. */
  x: number;
  /** Top edge of the square crop, in source pixels. */
  y: number;
  /** The square edge length, in source pixels. */
  size: number;
}

/**
 * Render a square crop of a loaded image to a 1080×1080 JPEG `File`. The crop
 * rectangle is in the image's natural pixel space, so the caller maps its
 * on-screen drag/zoom into that space. Falls back to the original file when the
 * browser cannot decode or re-encode it.
 */
export async function cropImageToSquare(
  file: File,
  rect: CropRect,
  edge = CROP_OUTPUT_EDGE,
): Promise<File> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return file;
  }
  const canvas = document.createElement("canvas");
  canvas.width = edge;
  canvas.height = edge;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, rect.x, rect.y, rect.size, rect.size, 0, 0, edge, edge);
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob(
      (result) => resolve(result),
      "image/jpeg",
      UPLOAD_JPEG_QUALITY,
    );
  });
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${name}-square.jpg`, { type: "image/jpeg" });
}

/**
 * The square edge, in pixels, a list thumbnail is saved at. 256 px stays sharp
 * at the largest size a thumbnail is shown (a 128 px tile at 2× density) while
 * cutting the pixel count to about two thirds of the old 320 px image.
 */
export const THUMBNAIL_EDGE = 256;
/** JPEG quality used when encoding a list thumbnail. */
export const THUMBNAIL_JPEG_QUALITY = 0.7;

/**
 * Render a 256×256 JPEG thumbnail from a cropped square photo file. List tiles
 * load this small image instead of the full photo, so a roster of hundreds of
 * tiles stays light. Falls back to the original file when the browser cannot
 * decode or re-encode it.
 */
export async function makeThumbnail(file: File): Promise<File> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    return file;
  }
  const blob = await encodeCanvas(
    image,
    THUMBNAIL_EDGE,
    THUMBNAIL_EDGE,
    THUMBNAIL_JPEG_QUALITY,
  );
  if (!blob) return file;
  const name = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${name}-thumb.jpg`, { type: "image/jpeg" });
}

/* ---------------------------------------------------------------------------
   Kiosk photo limits
   ---------------------------------------------------------------------------
   Every kiosk photo is lightened before it is sent: the cropped square is
   1080×1080 under 350 KB, the uncropped original is at most 1440 px on its
   longest edge under 500 KB, the list thumbnail is 320×320 under 40 KB, and
   the signature is under 150 KB. A file the browser cannot shrink is never
   sent untouched; the caller asks the person to retake it with the camera.
--------------------------------------------------------------------------- */

/** The square edge, in pixels, a kiosk cropped photo is saved at. */
export const KIOSK_CROPPED_EDGE = 1080;
/** The largest cropped photo, in bytes, the kiosk sends. */
export const KIOSK_CROPPED_MAX_BYTES = 350 * 1024;
/** The longest edge, in pixels, a kiosk original photo is kept at. */
export const KIOSK_ORIGINAL_EDGE = 1440;
/** The largest original photo, in bytes, the kiosk sends. */
export const KIOSK_ORIGINAL_MAX_BYTES = 500 * 1024;
/** The square edge, in pixels, a kiosk list thumbnail is saved at. */
export const KIOSK_THUMBNAIL_EDGE = 320;
/** The largest list thumbnail, in bytes, the kiosk sends. */
export const KIOSK_THUMBNAIL_MAX_BYTES = 40 * 1024;
/** The largest signature, in bytes, the kiosk sends. */
export const KIOSK_SIGNATURE_MAX_BYTES = 150 * 1024;

/**
 * Thrown when the browser cannot decode or re-encode a photo down to the
 * kiosk's size limits. The kiosk catches it and asks the person to take a new
 * photo with the camera, keeping every other answer.
 */
export class PhotoShrinkError extends Error {
  constructor(message = "The browser could not shrink this photo") {
    super(message);
    this.name = "PhotoShrinkError";
  }
}

/**
 * Re-encode an image to a JPEG at `width`×`height`, stepping the quality down
 * from 0.85 until the result fits `maxBytes`. Returns null when the browser
 * cannot decode or re-encode the image at all, so the caller can refuse to send
 * an untouched file.
 */
async function encodeWithinBytes(
  image: HTMLImageElement,
  width: number,
  height: number,
  maxBytes: number,
): Promise<Blob | null> {
  let quality = 0.85;
  let blob = await encodeCanvas(image, width, height, quality);
  while (blob && blob.size > maxBytes && quality > 0.3) {
    quality = Math.round((quality - 0.1) * 10) / 10;
    blob = await encodeCanvas(image, width, height, quality);
  }
  if (!blob || blob.size > maxBytes) return null;
  return blob;
}

/** Scale a dimension so its longest edge is at most `edge`, never below 1. */
function scaledSize(
  width: number,
  height: number,
  edge: number,
): { width: number; height: number } {
  const longest = Math.max(width, height);
  const scale = longest > edge ? edge / longest : 1;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** The three lightened images a kiosk sign-up sends. */
export interface KioskPhotoFiles {
  /** The 1080×1080 square under 350 KB. */
  cropped: File;
  /** The uncropped original, at most 1440 px, under 500 KB. */
  original: File;
  /** The 320×320 list thumbnail under 40 KB. */
  thumbnail: File;
}

/**
 * Lighten a kiosk photo before it is sent. The cropped square is re-encoded to
 * 1080×1080 under 350 KB, the uncropped original to at most 1440 px under
 * 500 KB, and a 320×320 thumbnail under 40 KB is made from the cropped square.
 * Throws `PhotoShrinkError` when the browser cannot decode or re-encode any of
 * them, so an untouched file is never sent.
 */
export async function prepareKioskPhoto(
  cropped: File,
  original: File,
): Promise<KioskPhotoFiles> {
  let croppedImage: HTMLImageElement;
  let originalImage: HTMLImageElement;
  try {
    [croppedImage, originalImage] = await Promise.all([
      loadImage(cropped),
      loadImage(original),
    ]);
  } catch {
    throw new PhotoShrinkError();
  }

  const croppedBlob = await encodeWithinBytes(
    croppedImage,
    KIOSK_CROPPED_EDGE,
    KIOSK_CROPPED_EDGE,
    KIOSK_CROPPED_MAX_BYTES,
  );
  if (!croppedBlob) throw new PhotoShrinkError();

  const originalSize = scaledSize(
    originalImage.naturalWidth,
    originalImage.naturalHeight,
    KIOSK_ORIGINAL_EDGE,
  );
  const originalBlob = await encodeWithinBytes(
    originalImage,
    originalSize.width,
    originalSize.height,
    KIOSK_ORIGINAL_MAX_BYTES,
  );
  if (!originalBlob) throw new PhotoShrinkError();

  const thumbnailBlob = await encodeWithinBytes(
    croppedImage,
    KIOSK_THUMBNAIL_EDGE,
    KIOSK_THUMBNAIL_EDGE,
    KIOSK_THUMBNAIL_MAX_BYTES,
  );
  if (!thumbnailBlob) throw new PhotoShrinkError();

  return {
    cropped: new File([croppedBlob], "photo-square.jpg", {
      type: "image/jpeg",
    }),
    original: new File([originalBlob], "photo-original.jpg", {
      type: "image/jpeg",
    }),
    thumbnail: new File([thumbnailBlob], "photo-thumb.jpg", {
      type: "image/jpeg",
    }),
  };
}

/**
 * Lighten a kiosk signature before it is sent: re-encode it as a JPEG under
 * 150 KB, keeping its aspect ratio. Throws `PhotoShrinkError` when the browser
 * cannot decode or re-encode it, so an untouched file is never sent.
 */
export async function prepareKioskSignature(file: File): Promise<File> {
  let image: HTMLImageElement;
  try {
    image = await loadImage(file);
  } catch {
    throw new PhotoShrinkError();
  }
  const blob = await encodeWithinBytes(
    image,
    image.naturalWidth,
    image.naturalHeight,
    KIOSK_SIGNATURE_MAX_BYTES,
  );
  if (!blob) throw new PhotoShrinkError();
  return new File([blob], "signature.jpg", { type: "image/jpeg" });
}

/** Motoko `Time.now()` nanoseconds -> JS Date. Returns null when invalid. */
export function timestampToDate(timestamp: Timestamp): Date | null {
  const date = new Date(Number(timestamp / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Motoko `DateOnly` (nanoseconds at UTC midnight) -> JS Date. The returned Date
 * is the UTC instant of that calendar day, so its `getUTC*` accessors are the
 * intended calendar values regardless of the device time zone.
 */
export function dateOnlyToDate(dateOnly: DateOnly): Date | null {
  const date = new Date(Number(dateOnly / 1_000_000n));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** The store fields `pretendDateToInstant` needs to match the backend clock. */
export interface PretendStoreTimes {
  /** IANA zone name; defaults to `America/Chicago` when absent. */
  timeZone?: string;
  /** AM shift start as minutes since local midnight; defaults to 10:00. */
  amShiftStart?: bigint;
  /** PM shift start as minutes since local midnight; defaults to 16:00. */
  pmShiftStart?: bigint;
}

/** The default store zone, matching the backend's `defaultTimeZone`. */
const DEFAULT_STORE_TIME_ZONE = "America/Chicago";
/** Seeded AM shift start (10:00) in minutes since local midnight. */
const DEFAULT_AM_SHIFT_START = 600n;
/** Seeded PM shift start (16:00) in minutes since local midnight. */
const DEFAULT_PM_SHIFT_START = 960n;

/**
 * The store zone's UTC offset in milliseconds at `instant`, resolved through
 * `Intl` so a DST transition is honored. Mirrors the backend's
 * `Age.utcOffsetSeconds` for America/Chicago (CDT -5h in summer, CST -6h in
 * winter).
 */
function storeOffsetMs(instant: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(instant);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? "0");
  const asUtc = Date.UTC(
    get("year"),
    get("month") - 1,
    get("day"),
    get("hour") % 24,
    get("minute"),
    get("second"),
  );
  return asUtc - instant.getTime();
}

/**
 * Resolve a demo "Pretend it's" value to the instant it stands for, matching
 * the backend's `effectiveNow`. The day is a UTC calendar day; the pretend time
 * is local midnight of that same calendar date in the store time zone (honoring
 * DST) plus the AM or PM shift start plus 30 minutes, so "Pretend it's Feb 2
 * AM" lands just inside the AM shift. The store fields may be passed either as
 * a `PretendStoreTimes` object or as positional `timeZone`, `amShiftStart` and
 * `pmShiftStart` arguments; the zone defaults to `America/Chicago` and the
 * shift starts default to the seeded 10:00 AM / 4:00 PM. Returns null when the
 * day is invalid.
 */
export function pretendDateToInstant(
  pretendDate: PretendDate,
  store?: PretendStoreTimes | string,
  amShiftStart?: bigint,
  pmShiftStart?: bigint,
): Date | null {
  const day = dateOnlyToDate(pretendDate.day);
  if (!day) return null;
  const timeZone =
    typeof store === "string" ? store : (store?.timeZone ?? undefined);
  const amStart =
    typeof store === "string" ? amShiftStart : store?.amShiftStart;
  const pmStart =
    typeof store === "string" ? pmShiftStart : store?.pmShiftStart;
  const zone = timeZone || DEFAULT_STORE_TIME_ZONE;
  const shiftStartMin =
    pretendDate.shift === DemoShift.pm
      ? (pmStart ?? DEFAULT_PM_SHIFT_START)
      : (amStart ?? DEFAULT_AM_SHIFT_START);

  // Local midnight of the pretend calendar date: UTC midnight of that date
  // minus the zone's offset for that date. The offset is resolved at the UTC
  // midnight instant, whose UTC calendar date is the pretend date itself, so
  // the DST rule for the correct day is applied.
  const utcMidnight = Date.UTC(
    day.getUTCFullYear(),
    day.getUTCMonth(),
    day.getUTCDate(),
  );
  const offsetMs = storeOffsetMs(new Date(utcMidnight), zone);
  const localMidnight = utcMidnight - offsetMs;
  const shiftMs = Number(shiftStartMin + 30n) * 60_000;
  const instant = new Date(localMidnight + shiftMs);
  return Number.isNaN(instant.getTime()) ? null : instant;
}

/**
 * Format a backend timestamp for display in the store's time zone; falls back
 * to an em dash. Pass `timeZone` (an IANA name such as `America/Chicago`) so a
 * schedule time reads the same on every device.
 */
export function formatTimestamp(
  timestamp: Timestamp,
  timeZone?: string,
): string {
  const date = timestampToDate(timestamp);
  if (!date) return "—";
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
}

/**
 * Format a backend date-only value for display in UTC; falls back to an em
 * dash. A date-only value is a calendar day, so it must not shift with the
 * device time zone.
 */
export function formatDateOnly(dateOnly: DateOnly): string {
  const date = dateOnlyToDate(dateOnly);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, {
    dateStyle: "medium",
    timeZone: "UTC",
  });
}

/**
 * Format a backend date-only value as a long date in UTC (e.g. "February 8,
 * 2027"); falls back to an em dash. Used where a calendar day is shown in full,
 * such as the opening-day countdown, and must not shift with the device zone.
 */
export function formatDateOnlyLong(dateOnly: DateOnly): string {
  const date = dateOnlyToDate(dateOnly);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, {
    dateStyle: "long",
    timeZone: "UTC",
  });
}

/**
 * Format a timestamp that represents a calendar day (e.g. a hire date) as a
 * date-only value in UTC, so it reads the same on every device. Delegates to
 * `formatDateOnly` after reducing the instant to its UTC calendar day.
 */
export function formatTimestampDateOnly(timestamp: Timestamp): string {
  const date = timestampToDate(timestamp);
  if (!date) return "—";
  return formatDateOnly(dateToDateOnly(date));
}

/** Convert a JS Date to a Motoko `Timestamp` (nanoseconds since epoch). */
export function dateToTimestamp(date: Date): Timestamp {
  return BigInt(date.getTime()) * 1_000_000n;
}

/** Convert a JS Date to a Motoko `DateOnly` (nanoseconds at UTC midnight). */
export function dateToDateOnly(date: Date): DateOnly {
  const utcMidnight = Date.UTC(
    date.getUTCFullYear(),
    date.getUTCMonth(),
    date.getUTCDate(),
  );
  return BigInt(utcMidnight) * 1_000_000n;
}

/**
 * Format a `DateOnly` as the `YYYY-MM-DD` value an `<input type="date">`
 * expects. Uses the UTC calendar day so the field never shifts with the device
 * time zone. Returns an empty string when the value is invalid.
 */
export function dateOnlyToInputValue(dateOnly: DateOnly): string {
  const date = dateOnlyToDate(dateOnly);
  if (!date) return "";
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Parse the `YYYY-MM-DD` value of an `<input type="date">` into a Motoko
 * `DateOnly` (nanoseconds at UTC midnight). Returns null when the value is
 * empty or not a valid calendar day.
 */
export function inputValueToDateOnly(value: string): DateOnly | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utcMidnight = Date.UTC(year, month - 1, day);
  const date = new Date(utcMidnight);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return BigInt(utcMidnight) * 1_000_000n;
}

/**
 * Format a date-only value as a short month and day (e.g. "Mar 14") in UTC, so
 * a birthday reads the same calendar day on every device.
 */
export function formatDateOnlyMonthDay(dateOnly: DateOnly): string | null {
  const date = dateOnlyToDate(dateOnly);
  if (!date) return null;
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/**
 * Format a timestamp as a medium date in the store's time zone (e.g. for the
 * opening timeline). Falls back to an em dash when invalid.
 */
export function formatTimestampMediumDate(
  timestamp: Timestamp,
  timeZone?: string,
): string {
  const date = timestampToDate(timestamp);
  if (!date) return "—";
  return date.toLocaleDateString(undefined, {
    dateStyle: "medium",
    timeZone,
  });
}

/**
 * The copy key for a roadie's derived hiring stage. The stage is computed by the
 * backend and is null for an archived roadie, which reads "Former" instead of a
 * stage tag. The key resolves through the shared dictionary so the label is
 * shown in English and Spanish.
 */
export function roadieStageLabelKey(stage: RoadieStage | undefined): string {
  switch (stage) {
    case RoadieStage.hired:
      return "roster.stage.hired";
    case RoadieStage.paperworkDone:
      return "roster.stage.paperworkDone";
    case RoadieStage.oriented:
      return "roster.stage.oriented";
    case RoadieStage.inTraining:
      return "roster.stage.inTraining";
    case RoadieStage.certified:
      return "roster.stage.certified";
    default:
      return "roster.stage.former";
  }
}

/**
 * The text and check-mark state for a roadie's stage tag. While the stage is
 * Hired the tag shows the latest completed paperwork step instead of "Hired":
 * none checked reads "Hired", a completed step reads that step's label (the
 * backend-derived `paperworkStep` text: the item's short label or its full
 * text) with a check mark, and every other stage keeps its own translated
 * label. The in-between step tags share the Hired tag color, so callers render
 * them with the hired tone. Either `label` (raw text) or `key` (copy key) is
 * set; render through `roadieStageTagText` so every surface agrees.
 */
export type RoadieStageTag =
  | { label: string; key?: undefined; done: true }
  | { key: string; label?: undefined; done: false };

export function roadieStageTag(
  stage: RoadieStage | undefined,
  paperworkStep?: string,
): RoadieStageTag {
  if (stage === RoadieStage.hired) {
    const label = paperworkStep?.trim();
    if (label) return { label, done: true };
  }
  return { key: roadieStageLabelKey(stage), done: false };
}

/**
 * The visible text of a stage tag: the completed step's label as returned by
 * the backend, or the translated stage label. The check mark is rendered by the
 * caller from `tag.done`.
 */
export function roadieStageTagText(
  tag: RoadieStageTag,
  t: (key: string) => string,
): string {
  return tag.label ?? t(tag.key);
}

/** Human label for a role enum value. */
export function roleLabel(role: string): string {
  const labels: Record<string, string> = {
    admin: "Admin",
    managingPartner: "Managing Partner",
    kitchenManager: "Kitchen Manager",
    serviceManager: "Service Manager",
    storeManager: "Store Manager",
    trainingManager: "Training Manager",
    leadership: "Leadership",
    visitingManager: "Visiting Manager",
    trainer: "Trainer",
    kiosk: "Kiosk",
    integration: "Integration",
  };
  return labels[role] ?? role;
}

/** Shorten a principal for display. */
export function shortPrincipal(principal: { toText(): string }): string {
  const text = principal.toText();
  return text.length > 12 ? `${text.slice(0, 5)}…${text.slice(-4)}` : text;
}

/**
 * Build a roadie's display name from their stored profile: the first or
 * preferred name followed by the last name, so the last name always shows
 * (e.g. "Mike Ditmore"). The last name is the last word of the stored full
 * name (`profile.name`); when the preferred name already ends with that last
 * name it is not repeated. With no preferred name the stored full name is shown
 * as it is, and a one-word full name is shown once.
 */
export function roadieDisplayName(
  profile:
    | { preferredName?: string | null; name?: string | null }
    | undefined
    | null,
): string {
  const fullName = profile?.name?.trim() ?? "";
  const preferred = profile?.preferredName?.trim() ?? "";
  if (!preferred) return fullName;
  const fullParts = fullName.split(/\s+/).filter(Boolean);
  const lastName = fullParts.length > 1 ? fullParts[fullParts.length - 1] : "";
  if (!lastName) return preferred;
  const preferredParts = preferred.split(/\s+/).filter(Boolean);
  const preferredLast = preferredParts[preferredParts.length - 1] ?? "";
  if (preferredLast.toLowerCase() === lastName.toLowerCase()) return preferred;
  return `${preferred} ${lastName}`;
}

/**
 * A roadie's number as three digits (e.g. 1 -> "001", 42 -> "042"). Numbers
 * wider than three digits are shown in full rather than truncated. Returns
 * null when the roadie has no number, so callers render no tag at all.
 */
export function roadieNumberDigits(
  roadieNumber: bigint | undefined | null,
): string | null {
  if (roadieNumber === undefined || roadieNumber === null) return null;
  const value = roadieNumber < 0n ? -roadieNumber : roadieNumber;
  return value.toString().padStart(3, "0");
}

/**
 * The number a roadie is allowed to display: only an hourly roadie carries a
 * number, so a non-hourly person (a manager, trainer or admin) returns null and
 * every caller renders no tag at all.
 */
function displayableRoadieNumber(
  roadieNumber: bigint | undefined | null,
  isHourly: boolean | undefined | null,
): bigint | null {
  if (!isHourly) return null;
  return roadieNumber ?? null;
}

/**
 * The card-back tag text for a roadie number ("NO. 001"), or null when the
 * roadie has no number or is not hourly.
 */
export function roadieNumberTag(
  roadieNumber: bigint | undefined | null,
  isHourly: boolean | undefined | null,
): string | null {
  const digits = roadieNumberDigits(
    displayableRoadieNumber(roadieNumber, isHourly),
  );
  return digits ? `NO. ${digits}` : null;
}

/**
 * The roster/detail text for a roadie number ("No. 001"), or null when the
 * roadie has no number or is not hourly.
 */
export function roadieNumberLabel(
  roadieNumber: bigint | undefined | null,
  isHourly: boolean | undefined | null,
): string | null {
  const digits = roadieNumberDigits(
    displayableRoadieNumber(roadieNumber, isHourly),
  );
  return digits ? `No. ${digits}` : null;
}

/**
 * Render a staff member's display name and title from their staff profile.
 * Prefers the preferred name over the full name, and appends the title when
 * present. Falls back to `fallback` (the localized "Unnamed user" copy) when no
 * profile exists or it carries no name, so a user approved before profiles
 * existed still renders a readable label.
 */
export function staffDisplayName(
  profile: StaffProfile | undefined | null,
  fallback = "Unnamed user",
): string {
  if (!profile) return fallback;
  const name = profile.preferredName?.trim() || profile.fullName?.trim();
  if (!name) return fallback;
  const title = profile.title?.trim();
  return title ? `${name} · ${title}` : name;
}
