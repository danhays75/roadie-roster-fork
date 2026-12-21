/**
 * Pure display helpers for the collectible roadie/leader card. These decide
 * the ribbon label, the crew pill text and the font sizes that keep long text
 * on one line, so they can be unit-tested without rendering the card.
 */

/**
 * The singular, uppercase ribbon label for a roadie's main position. The last
 * word drops a trailing "s" (but not "ss") when it is longer than three
 * letters, so "Servers" reads SERVER and "Hosts" reads HOST while "Expo" stays
 * EXPO. A roadie with no position returns an empty string so the caller can
 * fall back to the ROADIE label.
 */
export function singularPositionLabel(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "";
  const last = words[words.length - 1];
  if (last.length > 3 && last.endsWith("s") && !last.endsWith("ss")) {
    words[words.length - 1] = last.slice(0, -1);
  }
  return words.join(" ").toUpperCase();
}

/**
 * The gold crew pill text: "<CREW NAME> CREW" in uppercase, or the
 * "CREW: NOT ASSIGNED" fallback when the roadie has no crew.
 */
export function crewPillText(
  crewName: string | undefined,
  suffix: string,
  notAssigned: string,
): string {
  const trimmed = crewName?.trim();
  return trimmed ? `${trimmed} ${suffix}`.toUpperCase() : notAssigned;
}

/**
 * The gold crew pill font size, shrinking longer crew names so the pill (and
 * any second pill beside it) always fits on one line.
 */
export function crewPillFontSize(text: string): string | undefined {
  if (text.length > 26) return "3.4cqw";
  if (text.length > 20) return "4cqw";
  if (text.length > 15) return "4.6cqw";
  return undefined;
}

/**
 * The back-name font size for a single first or last name, shrinking long
 * names so each fits on its own line beside the headshot instead of breaking
 * mid-word.
 */
export function backNameFontSize(part: string): string | undefined {
  if (part.length > 12) return "6.4cqw";
  if (part.length >= 9) return "7.8cqw";
  return undefined;
}
