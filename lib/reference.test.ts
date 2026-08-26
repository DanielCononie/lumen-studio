import { describe, expect, it } from "vitest";

import {
  REFERENCE_ALPHABET,
  REFERENCE_PREFIX,
  buildReference,
  formatReference,
  normalizeReference,
} from "./reference";

describe("normalizeReference", () => {
  it.each([
    ["LMN-4K2P", "LMN4K2P"],
    ["lmn-4k2p", "LMN4K2P"],
    ["LMN4K2P", "LMN4K2P"],
    ["  lmn 4k2p ", "LMN4K2P"],
    ["LMN--4K2P", "LMN4K2P"],
  ])("reduces %s to %s", (input, expected) => {
    expect(normalizeReference(input)).toBe(expected);
  });

  it("is idempotent", () => {
    const once = normalizeReference("LMN-4K2P");
    expect(normalizeReference(once)).toBe(once);
  });
});

describe("formatReference", () => {
  it("inserts the dash after the prefix", () => {
    expect(formatReference("LMN4K2P")).toBe("LMN-4K2P");
  });

  it("accepts an already formatted reference without doubling the dash", () => {
    expect(formatReference("LMN-4K2P")).toBe("LMN-4K2P");
  });

  it("round-trips with normalizeReference", () => {
    const canonical = "LMN4K2P";
    expect(normalizeReference(formatReference(canonical))).toBe(canonical);
  });
});

describe("buildReference", () => {
  it("uses the prefix and the right length", () => {
    const reference = buildReference(() => 0);
    expect(reference).toBe("LMNAAAA");
    expect(normalizeReference(reference)).toBe(reference);
  });

  it("never produces characters that pair up when read aloud", () => {
    let index = 0;
    const references = Array.from({ length: 200 }, () =>
      buildReference((max) => index++ % max),
    );
    for (const reference of references) {
      const body = reference.slice(REFERENCE_PREFIX.length);
      expect(body).toMatch(new RegExp(`^[${REFERENCE_ALPHABET}]{4}$`));
      // B/8, I/1, O/0, S/5, U/V, Z/2 and 6/G are all excluded from the body.
      expect(body).not.toMatch(/[BIOSUVZ012568]/);
    }
  });
});
