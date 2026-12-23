/**
 * Tests for the kiosk submit helpers in `lib/kioskSubmit.ts`.
 *
 * The frontend has no test runner installed, so this file is a self-contained
 * Node script: it exercises the pure submit builders and the save-first-then-
 * attach flow against a fake actor. Run it with
 * `node src/lib/kioskSubmit.test.ts` from `src/frontend`; it exits non-zero on
 * the first failed assertion.
 */
import assert from "node:assert/strict";
import type { AvailabilityHours, ContactSet, RoadieProfile } from "@/backend";
import {
  type KioskContactInput,
  type KioskDetailsInput,
  type KioskImageRefs,
  type KioskSubmitActor,
  attachWithRetry,
  backendReason,
  errorDetail,
  runKioskSubmit,
  toContactSet,
  toProfile,
} from "@/lib/kioskSubmit";

const DETAILS: KioskDetailsInput = {
  firstName: "Camille",
  lastName: "Williams",
  preferredName: "",
  hometown: "Baton Rouge",
  hobbies: "",
  favoriteMovie: "",
  favoriteSnack: "Snickers",
  favoriteTeam: "",
  favoriteDrink: "Sweet tea",
  favoriteColor: "",
  funFact: "",
  goalHere: "",
  positionAppliedFor: "Server",
  shirtSize: "M",
  hatSize: "One size",
  shiftsWantedPerWeek: "4",
  weekdayLunch: "yes",
  ppClassEventId: "",
};

const CONTACT: KioskContactInput = {
  email: "camille@example.com",
  is18OrOlder: "yes",
  is21OrOlder: "yes",
};

const HOURS: AvailabilityHours[] = [
  {
    day: "wed" as AvailabilityHours["day"],
    earliestStart: 600n,
    latestEnd: 1380n,
  },
];

/** A fake actor that records every call and can fail the photo attach. */
function makeActor(options: { failPhotoAttach?: boolean } = {}) {
  const calls: string[] = [];
  let photoAttempts = 0;
  const actor: KioskSubmitActor = {
    submitSignup: async (
      profile: RoadieProfile,
      photo: Uint8Array | null,
      photoOriginal: Uint8Array | null,
      thumbnail: Uint8Array | null,
      signature: Uint8Array | null,
      contactSet: ContactSet,
      ppClassEventId: bigint | null,
      isHourly: boolean,
    ) => {
      calls.push("submitSignup");
      // The save-first design sends no image bytes in the first call.
      assert.equal(photo, null, "submitSignup must send no photo bytes");
      assert.equal(photoOriginal, null, "submitSignup must send no original");
      assert.equal(thumbnail, null, "submitSignup must send no thumbnail");
      assert.equal(profile.name, "Camille Williams");
      assert.equal(contactSet.email, "camille@example.com");
      assert.ok(Array.isArray(contactSet.availability));
      assert.ok(Array.isArray(contactSet.availabilityHours));
      assert.equal(ppClassEventId, null);
      assert.equal(isHourly, true);
      assert.equal(signature instanceof Uint8Array, true);
      return 42n;
    },
    attachSignupPhoto: async () => {
      photoAttempts += 1;
      calls.push(`attachSignupPhoto#${photoAttempts}`);
      if (options.failPhotoAttach) throw new Error("attach failed");
    },
    attachSignupOriginal: async () => {
      calls.push("attachSignupOriginal");
    },
    attachSignupThumbnail: async () => {
      calls.push("attachSignupThumbnail");
    },
    markSignupPhotoMissing: async (id: bigint) => {
      calls.push(`markSignupPhotoMissing#${id}`);
    },
  };
  return { actor, calls };
}

const IMAGES: KioskImageRefs = {
  photo: new Uint8Array([1, 2, 3]),
  photoOriginal: new Uint8Array([4, 5, 6]),
  thumbnail: new Uint8Array([7, 8, 9]),
  signature: new Uint8Array([10, 11, 12]),
};

// --- toContactSet defaults every list to an empty array ---------------------
const emptyContact = toContactSet(CONTACT, undefined, undefined);
assert.deepEqual(emptyContact.availability, []);
assert.deepEqual(emptyContact.availabilityHours, []);
assert.equal(emptyContact.is18OrOlder, true);
assert.equal(emptyContact.is21OrOlder, true);

const filledContact = toContactSet(
  CONTACT,
  new Set(["wed-am", "fri-pm"]),
  HOURS,
);
assert.equal(filledContact.availability.length, 2);
assert.deepEqual(filledContact.availability[0], { day: "wed", shift: "am" });
assert.equal(filledContact.availabilityHours.length, 1);

// --- toProfile builds the combined name and optional fields -----------------
const profile = toProfile(DETAILS);
assert.equal(profile.name, "Camille Williams");
assert.equal(profile.positionAppliedFor, "Server");
assert.equal(profile.shiftsWantedPerWeek, 4n);
assert.equal(profile.weekdayLunch, true);
assert.equal(profile.preferredName, undefined);

// --- backendReason strips the Motoko trap wrapper ---------------------------
assert.equal(
  backendReason(new Error("Error: That P&P class is full")),
  "That P&P class is full",
);
assert.equal(backendReason(new Error("Reject: Not allowed")), "Not allowed");
assert.equal(backendReason(null), null);

// --- errorDetail returns the stack for an Error -----------------------------
const stackError = new Error("boom");
assert.ok(errorDetail(stackError).includes("boom"));
assert.equal(errorDetail("plain text"), "plain text");

// --- attachWithRetry retries once and reports success -----------------------
let attempts = 0;
const retried = await attachWithRetry(async () => {
  attempts += 1;
  if (attempts < 2) throw new Error("first fails");
});
assert.equal(retried, true);
assert.equal(attempts, 2);

let alwaysFails = 0;
const failed = await attachWithRetry(async () => {
  alwaysFails += 1;
  throw new Error("always fails");
});
assert.equal(failed, false);
assert.equal(alwaysFails, 2);

// --- A full kiosk sign-up saves first, then attaches each image -------------
{
  const { actor, calls } = makeActor();
  const id = await runKioskSubmit(actor, {
    details: DETAILS,
    contact: CONTACT,
    availability: new Set(["wed-am"]),
    availabilityHours: HOURS,
    images: IMAGES,
  });
  assert.equal(id, 42n);
  assert.deepEqual(calls, [
    "submitSignup",
    "attachSignupPhoto#1",
    "attachSignupOriginal",
    "attachSignupThumbnail",
  ]);
}

// --- A failed photo attach after retrying marks the photo missing -----------
{
  const { actor, calls } = makeActor({ failPhotoAttach: true });
  const id = await runKioskSubmit(actor, {
    details: DETAILS,
    contact: CONTACT,
    availability: new Set(["wed-am"]),
    availabilityHours: HOURS,
    images: IMAGES,
  });
  assert.equal(id, 42n);
  // The photo is retried once, then marked missing; the other images still
  // attach so the saved application is never lost.
  assert.deepEqual(calls, [
    "submitSignup",
    "attachSignupPhoto#1",
    "attachSignupPhoto#2",
    "markSignupPhotoMissing#42",
    "attachSignupOriginal",
    "attachSignupThumbnail",
  ]);
}

// --- A failed submit keeps every answer ------------------------------------
// The submit builders are pure, so a thrown save leaves the caller's state
// untouched; this asserts the input object is not mutated by a failed run.
{
  const availability = new Set(["wed-am", "fri-pm"]);
  const hours = [...HOURS];
  const failingActor: KioskSubmitActor = {
    submitSignup: async () => {
      throw new Error("Error: Backend refused the sign-up");
    },
    attachSignupPhoto: async () => {},
    attachSignupOriginal: async () => {},
    attachSignupThumbnail: async () => {},
    markSignupPhotoMissing: async () => {},
  };
  let caught: unknown = null;
  try {
    await runKioskSubmit(failingActor, {
      details: DETAILS,
      contact: CONTACT,
      availability,
      availabilityHours: hours,
      images: IMAGES,
    });
  } catch (error) {
    caught = error;
  }
  assert.ok(caught instanceof Error);
  assert.equal(backendReason(caught), "Backend refused the sign-up");
  // Every answer is still present after the failed submit.
  assert.equal(availability.size, 2);
  assert.equal(hours.length, 1);
  assert.equal(DETAILS.firstName, "Camille");
  assert.equal(CONTACT.email, "camille@example.com");
}

console.log("kioskSubmit tests passed");
