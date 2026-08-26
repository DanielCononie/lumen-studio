import { beforeEach, describe, expect, it } from "vitest";

import { hit, resetRateLimits } from "./rate-limit";

const WINDOW = 10 * 60_000;
const LIMIT = { limit: 3, windowMs: WINDOW };
const T0 = 1_000_000;

beforeEach(resetRateLimits);

describe("hit", () => {
  it("allows requests up to the limit", () => {
    expect(hit("a", LIMIT, T0).ok).toBe(true);
    expect(hit("a", LIMIT, T0).ok).toBe(true);
    expect(hit("a", LIMIT, T0).ok).toBe(true);
  });

  it("blocks the one after", () => {
    for (let i = 0; i < 3; i++) hit("a", LIMIT, T0);
    expect(hit("a", LIMIT, T0).ok).toBe(false);
  });

  it("counts each key separately", () => {
    for (let i = 0; i < 3; i++) hit("a", LIMIT, T0);
    expect(hit("b", LIMIT, T0).ok).toBe(true);
  });

  it("reports how long until the window resets", () => {
    for (let i = 0; i < 4; i++) hit("a", LIMIT, T0);
    const result = hit("a", LIMIT, T0 + 60_000);
    expect(result.ok).toBe(false);
    expect(result.retryAfterSeconds).toBe(9 * 60);
  });

  it("lets requests through again once the window passes", () => {
    for (let i = 0; i < 4; i++) hit("a", LIMIT, T0);
    expect(hit("a", LIMIT, T0 + WINDOW).ok).toBe(true);
  });

  it("does not extend the window on a blocked attempt", () => {
    // A brute-force attempt hammering the endpoint must not push its own
    // reset further out — that would make the block permanent.
    for (let i = 0; i < 10; i++) hit("a", LIMIT, T0 + i * 1_000);
    expect(hit("a", LIMIT, T0 + WINDOW).ok).toBe(true);
  });

  it("reports the remaining allowance", () => {
    expect(hit("a", LIMIT, T0).remaining).toBe(2);
    expect(hit("a", LIMIT, T0).remaining).toBe(1);
    expect(hit("a", LIMIT, T0).remaining).toBe(0);
    expect(hit("a", LIMIT, T0).remaining).toBe(0);
  });
});
