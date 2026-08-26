/**
 * Booking references.
 *
 * One module owns the format, because it is written in three places (the
 * seed, the booking action, and anything importing data) and read in two
 * (the lookup form, and a URL someone typed off a printout). When those
 * drifted apart — the seed writing `LMN-4K2P` while the action wrote
 * `LMN4K2P` — every seeded booking became unfindable.
 *
 * The rule: **stored canonical, displayed formatted.**
 *   canonical  LMN4K2P   — what lives in the column and appears in URLs
 *   display    LMN-4K2P  — what a human reads, hears, and types back
 */

/**
 * Deliberately excludes O/0, I/1/L and U/V. A reference has to survive being
 * read down a phone line and written on a card by hand.
 */
export const REFERENCE_ALPHABET = "ACDEFGHJKLMNPQRTWXY3479";

export const REFERENCE_PREFIX = "LMN";

/** Characters after the prefix. 23^4 ≈ 280,000 combinations. */
export const REFERENCE_BODY_LENGTH = 4;

/**
 * Anything a human might type, reduced to the stored form: dashes and spaces
 * removed, upper-cased.
 */
export function normalizeReference(input: string): string {
  return input.replace(/[\s-]/g, "").toUpperCase();
}

/** `LMN4K2P` → `LMN-4K2P`. Display only; never store this. */
export function formatReference(reference: string): string {
  const canonical = normalizeReference(reference);
  return canonical.length > REFERENCE_PREFIX.length
    ? `${canonical.slice(0, REFERENCE_PREFIX.length)}-${canonical.slice(REFERENCE_PREFIX.length)}`
    : canonical;
}

/** Build a reference from a source of random indices into the alphabet. */
export function buildReference(pickIndex: (max: number) => number): string {
  let body = "";
  for (let i = 0; i < REFERENCE_BODY_LENGTH; i++) {
    body += REFERENCE_ALPHABET[pickIndex(REFERENCE_ALPHABET.length)];
  }
  return `${REFERENCE_PREFIX}${body}`;
}
