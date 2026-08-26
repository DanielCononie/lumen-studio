import { describe, expect, it } from "vitest";

import { getManageability } from "./booking-policy";

const NOW = new Date("2026-09-14T12:00:00Z");
const CUTOFF = 24;

/** `hours` from NOW. */
function at(hours: number): Date {
  return new Date(NOW.getTime() + hours * 60 * 60 * 1000);
}

function check(status: Parameters<typeof getManageability>[0]["status"], hours: number) {
  return getManageability({
    status,
    startAt: at(hours),
    cancellationCutoffHours: CUTOFF,
    now: NOW,
  });
}

describe("getManageability", () => {
  it("allows both actions comfortably ahead of the cutoff", () => {
    const result = check("confirmed", 72);
    expect(result).toMatchObject({
      canCancel: true,
      canReschedule: true,
      block: null,
    });
  });

  it("allows changes one minute before the cutoff closes", () => {
    const result = check("confirmed", CUTOFF + 1 / 60);
    expect(result.canCancel).toBe(true);
  });

  it("blocks changes exactly at the cutoff", () => {
    // The cutoff is a deadline, not a grace period: at T-24h it has closed.
    const result = check("confirmed", CUTOFF);
    expect(result).toMatchObject({ canCancel: false, block: "inside_cutoff" });
  });

  it("blocks changes inside the cutoff", () => {
    expect(check("confirmed", 6).block).toBe("inside_cutoff");
  });

  it("blocks an appointment that has already started", () => {
    expect(check("confirmed", -0.5).block).toBe("past");
  });

  it("treats the exact start moment as past, not inside the cutoff", () => {
    expect(check("confirmed", 0).block).toBe("past");
  });

  it.each([
    ["cancelled", "cancelled"],
    ["completed", "completed"],
    ["no_show", "no_show"],
  ] as const)("blocks a %s appointment even when far in the future", (status, block) => {
    const result = check(status, 200);
    expect(result).toMatchObject({ canCancel: false, canReschedule: false, block });
  });

  it("reports status before timing", () => {
    // A cancelled booking two hours away is 'cancelled', not 'inside_cutoff' —
    // the customer needs to know it's gone, not that they're late.
    expect(check("cancelled", 2).block).toBe("cancelled");
  });

  it("computes the cutoff moment from the start time", () => {
    const result = check("confirmed", 72);
    expect(result.cutoffAt.toISOString()).toBe("2026-09-16T12:00:00.000Z");
  });

  it("reports hours remaining, negative once started", () => {
    expect(check("confirmed", 30).hoursUntilStart).toBeCloseTo(30);
    expect(check("confirmed", -3).hoursUntilStart).toBeCloseTo(-3);
  });

  it("honours a zero-hour cutoff as 'right up to the start'", () => {
    const result = getManageability({
      status: "confirmed",
      startAt: at(0.25),
      cancellationCutoffHours: 0,
      now: NOW,
    });
    expect(result.canCancel).toBe(true);
  });
});
