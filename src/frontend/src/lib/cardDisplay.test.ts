/**
 * Tests for the card display helpers in `lib/cardDisplay.ts`.
 *
 * The frontend has no test runner installed, so this file is a self-contained
 * Node script: it asserts the singular ribbon rule, the crew pill text and the
 * shrink-to-fit font sizes. Run it with `node src/lib/cardDisplay.test.ts` from
 * `src/frontend`; it exits non-zero on the first failed assertion.
 */
import assert from "node:assert/strict";
import {
  backNameFontSize,
  crewPillFontSize,
  crewPillText,
  singularPositionLabel,
} from "@/lib/cardDisplay";

// The singular ribbon rule: drop a trailing "s" (not "ss") on a last word
// longer than three letters, otherwise leave the word as is.
assert.equal(singularPositionLabel("Servers"), "SERVER");
assert.equal(singularPositionLabel("Hosts"), "HOST");
assert.equal(singularPositionLabel("Bartenders"), "BARTENDER");
assert.equal(singularPositionLabel("Server assistants"), "SERVER ASSISTANT");
assert.equal(singularPositionLabel("To-go"), "TO-GO");
assert.equal(singularPositionLabel("Expo"), "EXPO");
assert.equal(singularPositionLabel("Silverware roller"), "SILVERWARE ROLLER");
// A word ending in "ss" keeps its final s.
assert.equal(singularPositionLabel("Hostess"), "HOSTESS");
// A three-letter word ending in "s" is left as is.
assert.equal(singularPositionLabel("Buss"), "BUSS");
// No position returns an empty string so the caller falls back to ROADIE.
assert.equal(singularPositionLabel(""), "");
assert.equal(singularPositionLabel("   "), "");

// The crew pill text: "<CREW NAME> CREW" uppercase, or the not-assigned line.
assert.equal(
  crewPillText("Cass's Crazies", "CREW", "CREW: NOT ASSIGNED"),
  "CASS'S CRAZIES CREW",
);
assert.equal(
  crewPillText(undefined, "CREW", "CREW: NOT ASSIGNED"),
  "CREW: NOT ASSIGNED",
);
assert.equal(
  crewPillText("   ", "CREW", "CREW: NOT ASSIGNED"),
  "CREW: NOT ASSIGNED",
);

// The crew pill shrinks as the text grows.
assert.equal(crewPillFontSize("CASS'S CRAZIES CREW"), "4.6cqw");
assert.equal(crewPillFontSize("A".repeat(15)), undefined);
assert.equal(crewPillFontSize("A".repeat(16)), "4.6cqw");
assert.equal(crewPillFontSize("A".repeat(21)), "4cqw");
assert.equal(crewPillFontSize("A".repeat(27)), "3.4cqw");

// Long back names shrink to fit one line each.
assert.equal(backNameFontSize("SLAUGHTER"), "7.8cqw");
assert.equal(backNameFontSize("MONTGOMERY"), "7.8cqw");
assert.equal(backNameFontSize("VANDERBILT"), "7.8cqw");
assert.equal(backNameFontSize("VANDERBILTONS"), "6.4cqw");
assert.equal(backNameFontSize("Camille"), undefined);

console.log("cardDisplay tests passed");
