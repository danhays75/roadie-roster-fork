import type {
  AvailabilityHours,
  AvailabilitySlot,
  ContactSet,
  RoadieProfile,
  Shift,
  Weekday,
} from "@/backend";

/**
 * The kiosk's collected details, as the Details step holds them. Kept here so
 * the pure submit builders can be tested without React.
 */
export interface KioskDetailsInput {
  firstName: string;
  lastName: string;
  preferredName: string;
  hometown: string;
  hobbies: string;
  favoriteMovie: string;
  favoriteSnack: string;
  favoriteTeam: string;
  favoriteDrink: string;
  favoriteColor: string;
  funFact: string;
  goalHere: string;
  positionAppliedFor: string;
  shirtSize: string;
  hatSize: string;
  shiftsWantedPerWeek: string;
  weekdayLunch: "" | "yes" | "no";
  ppClassEventId: string;
}

/** The kiosk's collected contact answers, as the Contact step holds them. */
export interface KioskContactInput {
  email: string;
  is18OrOlder: "" | "yes" | "no";
  is21OrOlder: "" | "yes" | "no";
}

/** Build the backend `RoadieProfile` from the collected details. */
export function toProfile(details: KioskDetailsInput): RoadieProfile {
  const shifts = Number.parseInt(details.shiftsWantedPerWeek, 10);
  const fullName = [details.firstName.trim(), details.lastName.trim()]
    .filter(Boolean)
    .join(" ");
  return {
    name: fullName,
    preferredName: details.preferredName.trim() || undefined,
    hometown: details.hometown.trim() || undefined,
    hobbies: details.hobbies.trim() || undefined,
    favoriteMovie: details.favoriteMovie.trim() || undefined,
    favoriteSnack: details.favoriteSnack.trim() || undefined,
    favoriteTeam: details.favoriteTeam.trim() || undefined,
    favoriteDrink: details.favoriteDrink.trim() || undefined,
    favoriteColor: details.favoriteColor.trim() || undefined,
    funFact: details.funFact.trim() || undefined,
    goalHere: details.goalHere.trim() || undefined,
    positionAppliedFor: details.positionAppliedFor.trim() || undefined,
    shirtSize: details.shirtSize || undefined,
    hatSize: details.hatSize || undefined,
    shiftsWantedPerWeek: Number.isNaN(shifts) ? undefined : BigInt(shifts),
    weekdayLunch:
      details.weekdayLunch === "" ? undefined : details.weekdayLunch === "yes",
  };
}

/**
 * Build the backend `ContactSet` from the collected contact + availability.
 * Every list defaults to an empty array so a missing value is never `undefined`
 * (which the backend would fail to decode as a list).
 */
export function toContactSet(
  contact: KioskContactInput,
  availability: Set<string> | undefined,
  availabilityHours: AvailabilityHours[] | undefined,
): ContactSet {
  const slots: AvailabilitySlot[] = [];
  for (const key of availability ?? []) {
    const [day, shift] = key.split("-") as [Weekday, Shift];
    slots.push({ day, shift });
  }
  return {
    email: contact.email.trim(),
    is18OrOlder: contact.is18OrOlder === "yes",
    is21OrOlder: contact.is21OrOlder === "yes",
    availability: slots,
    availabilityHours: availabilityHours ?? [],
    availabilityResignPending: false,
  };
}

/** Read the backend's own refusal text from a failed call, if it has one. */
export function backendReason(error: unknown): string | null {
  if (!error) return null;
  const raw =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : null;
  if (!raw) return null;
  // Motoko traps arrive as `Error: <reason>`; strip the wrapper and any
  // leading "Reject" prefix so only the human-readable reason remains.
  const cleaned = raw
    .replace(/^Error:\s*/i, "")
    .replace(/^Reject(?:ed)?:\s*/i, "")
    .trim();
  return cleaned.length > 0 ? cleaned : null;
}

/** The full error text and stack for the console and the Details line. */
export function errorDetail(error: unknown): string {
  if (error instanceof Error) {
    return error.stack ?? `${error.name}: ${error.message}`;
  }
  if (typeof error === "string") return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

/**
 * Attach one image to a saved sign-up, retrying once. Returns true when an
 * attempt succeeds; false when both attempts fail, so the caller can mark the
 * sign-up photo missing.
 */
export async function attachWithRetry(
  send: () => Promise<void>,
): Promise<boolean> {
  try {
    await send();
    return true;
  } catch {
    try {
      await send();
      return true;
    } catch {
      return false;
    }
  }
}

/** The image bytes a kiosk submit sends, each already lightened. */
export interface KioskImageRefs {
  photo: Uint8Array | null;
  photoOriginal: Uint8Array | null;
  thumbnail: Uint8Array | null;
  signature: Uint8Array | null;
}

/** The actor methods a kiosk submit calls, narrowed for testing. */
export interface KioskSubmitActor {
  submitSignup: (
    profile: RoadieProfile,
    photo: Uint8Array | null,
    photoOriginal: Uint8Array | null,
    thumbnail: Uint8Array | null,
    signature: Uint8Array | null,
    contactSet: ContactSet,
    ppClassEventId: bigint | null,
    isHourly: boolean,
  ) => Promise<bigint>;
  attachSignupPhoto: (id: bigint, photo: Uint8Array) => Promise<void>;
  attachSignupOriginal: (id: bigint, original: Uint8Array) => Promise<void>;
  attachSignupThumbnail: (id: bigint, thumbnail: Uint8Array) => Promise<void>;
  markSignupPhotoMissing: (id: bigint) => Promise<void>;
}

/** The arguments a kiosk submit builds before it calls the actor. */
export interface KioskSubmitInput {
  details: KioskDetailsInput;
  contact: KioskContactInput;
  availability: Set<string> | undefined;
  availabilityHours: AvailabilityHours[] | undefined;
  images: KioskImageRefs;
}

/**
 * Run the kiosk submit: save the sign-up first with no image bytes, then
 * attach each image in its own small call, retrying once. When the photo attach
 * still fails after retrying, mark the sign-up photo missing so a manager sees
 * it in Approvals. Returns the saved sign-up id.
 */
export async function runKioskSubmit(
  actor: KioskSubmitActor,
  input: KioskSubmitInput,
): Promise<bigint> {
  const { details, contact, availability, availabilityHours, images } = input;
  const signupId = await actor.submitSignup(
    toProfile(details),
    null,
    null,
    null,
    images.signature,
    toContactSet(contact, availability, availabilityHours),
    details.ppClassEventId ? BigInt(details.ppClassEventId) : null,
    true,
  );
  if (images.photo) {
    const attached = await attachWithRetry(() =>
      actor.attachSignupPhoto(signupId, images.photo as Uint8Array),
    );
    if (!attached) {
      await actor.markSignupPhotoMissing(signupId).catch(() => undefined);
    }
  }
  if (images.photoOriginal) {
    await attachWithRetry(() =>
      actor.attachSignupOriginal(signupId, images.photoOriginal as Uint8Array),
    );
  }
  if (images.thumbnail) {
    await attachWithRetry(() =>
      actor.attachSignupThumbnail(signupId, images.thumbnail as Uint8Array),
    );
  }
  return signupId;
}
