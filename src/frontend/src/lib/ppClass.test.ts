/**
 * Tests for the P&P class formatters in `lib/ppClass.ts`.
 *
 * The frontend has no test runner installed, so this file is a self-contained
 * Node script: it formats the listed class instants in America/Chicago and
 * asserts the full range, the short form and the (past) marker. Run it with
 * `node src/lib/ppClass.test.ts` from `src/frontend`; it exits non-zero on the
 * first failed assertion.
 */
import assert from "node:assert/strict";
import type { DateTime } from "@/backend";
import {
  formatPpClass,
  formatPpClassShort,
  formatPpClassShortWithPast,
  formatPpClassWithPast,
  isPastPpClass,
} from "@/lib/ppClass";

const STORE_ZONE = "America/Chicago";

/** A backend `DateTime` (nanoseconds) for an instant given in UTC. */
function instant(iso: string): DateTime {
  return BigInt(new Date(iso).getTime()) * 1_000_000n;
}

// Sat Jan 16 2027, 11:00 AM - 1:00 PM America/Chicago (CST, UTC-6).
const SAT_MORNING = {
  name: "Policies & Procedures",
  start: instant("2027-01-16T17:00:00Z"),
  end: instant("2027-01-16T19:00:00Z"),
};

// Sat Jan 16 2027, 7:00 PM - 9:00 PM America/Chicago.
const SAT_EVENING = {
  name: "Policies & Procedures",
  start: instant("2027-01-17T01:00:00Z"),
  end: instant("2027-01-17T03:00:00Z"),
};

// Mon Jan 18 2027, 7:00 PM - 9:00 PM America/Chicago.
const MON_EVENING = {
  name: "Policies & Procedures",
  start: instant("2027-01-19T01:00:00Z"),
  end: instant("2027-01-19T03:00:00Z"),
};

// The full range reads the store-time AM/PM, never the device zone or UTC.
assert.equal(
  formatPpClass(SAT_MORNING, STORE_ZONE),
  "Sat, Jan 16 · 11:00 AM - 1:00 PM",
);
assert.equal(
  formatPpClass(SAT_EVENING, STORE_ZONE),
  "Sat, Jan 16 · 7:00 PM - 9:00 PM",
);
assert.equal(
  formatPpClass(MON_EVENING, STORE_ZONE),
  "Mon, Jan 18 · 7:00 PM - 9:00 PM",
);

// The short form reads like P&P with the store-time hour and day period.
assert.equal(
  formatPpClassShort(SAT_MORNING, STORE_ZONE),
  "P&P: Sat Jan 16, 11 AM",
);
assert.equal(
  formatPpClassShort(SAT_EVENING, STORE_ZONE),
  "P&P: Sat Jan 16, 7 PM",
);
assert.equal(
  formatPpClassShort(MON_EVENING, STORE_ZONE),
  "P&P: Mon Jan 18, 7 PM",
);

// A make-up class keeps its marker after the time.
assert.equal(
  formatPpClass({ ...SAT_MORNING, name: "Make-up P&P" }, STORE_ZONE),
  "Sat, Jan 16 · 11:00 AM - 1:00 PM (Make-up)",
);

// A class whose start has passed is marked (past); an upcoming one is not.
const before = new Date("2027-01-16T16:00:00Z");
const after = new Date("2027-01-16T18:00:00Z");
assert.equal(isPastPpClass(SAT_MORNING, before), false);
assert.equal(isPastPpClass(SAT_MORNING, after), true);
assert.equal(
  formatPpClassWithPast(SAT_MORNING, STORE_ZONE, "(past)", after),
  "Sat, Jan 16 · 11:00 AM - 1:00 PM (past)",
);
assert.equal(
  formatPpClassShortWithPast(SAT_MORNING, STORE_ZONE, "(past)", after),
  "P&P: Sat Jan 16, 11 AM (past)",
);
assert.equal(
  formatPpClassShortWithPast(SAT_MORNING, STORE_ZONE, "(past)", before),
  "P&P: Sat Jan 16, 11 AM",
);

console.log("ppClass formatter tests passed");
