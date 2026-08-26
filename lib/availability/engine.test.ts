import { describe, expect, it } from "vitest";

import { toInstant } from "@/lib/time";

import {
  findNextAvailableDate,
  getDayAvailability,
  getRangeAvailability,
  resolveBusinessDay,
  validateSlot,
} from "./engine";
import type {
  BookingRules,
  BusyInterval,
  DateException,
  ServiceRules,
  WeeklyHours,
} from "./types";

const TZ = "America/New_York";

const rules: BookingRules = {
  timezone: TZ,
  minLeadMinutes: 120,
  maxAdvanceDays: 60,
  slotGranularityMinutes: 15,
};

/** 60 minutes with the customer, 10 minutes of turnaround afterwards. */
const cut: ServiceRules = { durationMinutes: 60, bufferAfterMinutes: 10 };
const quick: ServiceRules = { durationMinutes: 15, bufferAfterMinutes: 5 };
const long: ServiceRules = { durationMinutes: 180, bufferAfterMinutes: 20 };

/** Open 10:00–18:00 every day, so the tests control the calendar, not the week. */
const alwaysOpen: WeeklyHours[] = Array.from({ length: 7 }, (_, dayOfWeek) => ({
  dayOfWeek,
  isClosed: false,
  openTime: "10:00:00",
  closeTime: "18:00:00",
}));

/** A Monday in a stable part of the year, far from any DST transition. */
const MONDAY = "2026-09-14";
/** 08:00 local — before opening, so lead time never interferes by accident. */
const NOW = toInstant(MONDAY, "08:00", TZ);

function busy(date: string, from: string, to: string): BusyInterval {
  return { startAt: toInstant(date, from, TZ), endAt: toInstant(date, to, TZ) };
}

function day(overrides: Partial<Parameters<typeof getDayAvailability>[0]> = {}) {
  return getDayAvailability({
    date: MONDAY,
    service: cut,
    rules,
    weeklyHours: alwaysOpen,
    exceptions: [],
    busy: [],
    now: NOW,
    ...overrides,
  });
}

const times = (result: ReturnType<typeof day>) => result.slots.map((s) => s.time);

/* ------------------------------------------------------------------------ */

describe("resolveBusinessDay", () => {
  it("falls back to the weekly template", () => {
    const resolved = resolveBusinessDay(MONDAY, alwaysOpen, []);
    expect(resolved).toMatchObject({
      isClosed: false,
      openTime: "10:00",
      closeTime: "18:00",
      source: "weekly",
    });
  });

  it("normalises Postgres time values to HH:MM", () => {
    expect(resolveBusinessDay(MONDAY, alwaysOpen, []).openTime).toBe("10:00");
  });

  it("treats a missing weekday row as closed rather than open 24 hours", () => {
    expect(resolveBusinessDay(MONDAY, [], []).isClosed).toBe(true);
  });

  it("lets a dated exception close a normally open day", () => {
    const exceptions: DateException[] = [
      { date: MONDAY, isClosed: true, openTime: null, closeTime: null, note: "Holiday" },
    ];
    expect(resolveBusinessDay(MONDAY, alwaysOpen, exceptions)).toMatchObject({
      isClosed: true,
      note: "Holiday",
      source: "exception",
    });
  });

  it("lets a dated exception open a normally closed day", () => {
    const closedWeek = alwaysOpen.map((h) => ({ ...h, isClosed: true }));
    const exceptions: DateException[] = [
      {
        date: MONDAY,
        isClosed: false,
        openTime: "12:00:00",
        closeTime: "16:00:00",
        note: "Pop-up",
      },
    ];
    expect(resolveBusinessDay(MONDAY, closedWeek, exceptions)).toMatchObject({
      isClosed: false,
      openTime: "12:00",
      closeTime: "16:00",
    });
  });

  it("treats an open exception with no hours as closed rather than 24 hours", () => {
    const exceptions: DateException[] = [
      { date: MONDAY, isClosed: false, openTime: null, closeTime: null, note: null },
    ];
    expect(resolveBusinessDay(MONDAY, alwaysOpen, exceptions).isClosed).toBe(true);
  });

  it("ignores exceptions for other dates", () => {
    const exceptions: DateException[] = [
      { date: "2026-09-15", isClosed: true, openTime: null, closeTime: null, note: "x" },
    ];
    expect(resolveBusinessDay(MONDAY, alwaysOpen, exceptions).isClosed).toBe(false);
  });
});

describe("slot generation", () => {
  it("offers slots on the granularity grid", () => {
    expect(times(day()).slice(0, 4)).toEqual(["10:00", "10:15", "10:30", "10:45"]);
  });

  it("anchors the grid to midnight, not to opening time", () => {
    const oddHours = alwaysOpen.map((h) => ({ ...h, openTime: "10:10:00" }));
    expect(times(day({ weeklyHours: oddHours }))[0]).toBe("10:15");
  });

  it("stops so the customer's time ends by closing", () => {
    // 18:00 close, 60-minute service → last start is 17:00.
    expect(times(day()).at(-1)).toBe("17:00");
  });

  it("lets the buffer run past closing time", () => {
    // The 17:00 slot ends at 18:00 for the customer, 18:10 on the diary.
    const last = day().slots.at(-1)!;
    expect(last.customerEnd).toEqual(toInstant(MONDAY, "18:00", TZ));
    expect(last.end).toEqual(toInstant(MONDAY, "18:10", TZ));
  });

  it("offers nothing when the service is longer than the opening hours", () => {
    const result = day({ service: { durationMinutes: 600, bufferAfterMinutes: 0 } });
    expect(result.slots).toHaveLength(0);
    expect(result.status).toBe("fully_booked");
  });

  it("offers more slots for a shorter service", () => {
    expect(times(day({ service: quick })).length).toBeGreaterThan(
      times(day({ service: cut })).length,
    );
  });

  it("returns instants, not wall-clock strings pretending to be instants", () => {
    const first = day().slots[0];
    expect(first.start.toISOString()).toBe("2026-09-14T14:00:00.000Z"); // 10:00 EDT
  });
});

describe("conflicts", () => {
  it("removes slots that collide with an existing appointment", () => {
    const result = times(day({ busy: [busy(MONDAY, "12:00", "13:00")] }));
    // A 70-minute block can't start anywhere from 10:50 through 13:00.
    expect(result).not.toContain("12:00");
    expect(result).not.toContain("11:15");
    expect(result).not.toContain("12:45");
    expect(result).toContain("13:00");
  });

  it("allows a booking that starts exactly when another ends", () => {
    expect(times(day({ busy: [busy(MONDAY, "10:00", "13:00")] }))).toContain("13:00");
  });

  it("allows a booking that ends exactly when another starts", () => {
    // A 15-minute service with no buffer blocks 12:45–13:00 exactly. Because
    // intervals are half-open, that must not conflict with a 13:00 start.
    const flush = { durationMinutes: 15, bufferAfterMinutes: 0 };
    expect(
      times(day({ service: flush, busy: [busy(MONDAY, "13:00", "16:00")] })),
    ).toContain("12:45");
  });

  it("counts the buffer when checking for conflicts", () => {
    // Service ends 12:00 for the customer but blocks until 12:10, so an
    // 11:00 start must be refused when something occupies 12:05.
    const result = times(day({ busy: [busy(MONDAY, "12:05", "12:30")] }));
    expect(result).not.toContain("11:00");
    expect(result).toContain("12:30");
  });

  it("treats time blocks exactly like appointments", () => {
    const lunch = busy(MONDAY, "13:00", "13:45");
    expect(times(day({ busy: [lunch] }))).not.toContain("13:00");
  });

  it("handles several overlapping busy intervals", () => {
    const result = times(
      day({
        busy: [
          busy(MONDAY, "10:00", "11:30"),
          busy(MONDAY, "11:00", "12:00"),
          busy(MONDAY, "14:00", "15:00"),
        ],
      }),
    );
    expect(result).toEqual([
      // Free between the 12:00 end of the second block and the 14:00 booking:
      // a 70-minute block starting at 13:00 would run to 14:10, so 12:45 is last.
      "12:00",
      "12:15",
      "12:30",
      "12:45",
      // Then free from 15:00 until the 17:00 last start (customer out at 18:00).
      "15:00",
      "15:15",
      "15:30",
      "15:45",
      "16:00",
      "16:15",
      "16:30",
      "16:45",
      "17:00",
    ]);
  });

  it("reports a fully booked day", () => {
    const result = day({ busy: [busy(MONDAY, "09:00", "19:00")] });
    expect(result.status).toBe("fully_booked");
    expect(result.bookable).toBe(false);
  });

  it("ignores busy intervals on other days", () => {
    expect(times(day({ busy: [busy("2026-09-15", "10:00", "18:00")] }))).toHaveLength(
      times(day()).length,
    );
  });
});

describe("lead time", () => {
  it("hides slots inside the minimum notice window", () => {
    const result = times(day({ now: toInstant(MONDAY, "11:00", TZ) }));
    expect(result).not.toContain("12:00"); // only 60 minutes away
    expect(result).not.toContain("12:45"); // 105 minutes — still short
    expect(result[0]).toBe("13:00"); // exactly 120 minutes
  });

  it("offers everything when lead time is zero", () => {
    const result = times(
      day({
        rules: { ...rules, minLeadMinutes: 0 },
        now: toInstant(MONDAY, "11:00", TZ),
      }),
    );
    expect(result[0]).toBe("11:00");
  });

  it("distinguishes 'too late today' from 'fully booked'", () => {
    const result = day({ now: toInstant(MONDAY, "17:30", TZ) });
    expect(result.status).toBe("too_late_today");
  });

  it("still reports a booked-out future day as fully booked, not too late", () => {
    const result = day({
      date: "2026-09-21",
      busy: [busy("2026-09-21", "09:00", "19:00")],
    });
    expect(result.status).toBe("fully_booked");
  });
});

describe("booking window", () => {
  it("refuses dates in the past", () => {
    const result = day({ date: "2026-09-13" });
    expect(result.status).toBe("past");
    expect(result.slots).toHaveLength(0);
  });

  it("allows the last day of the horizon", () => {
    expect(day({ date: "2026-11-13" }).status).toBe("open"); // +60 days
  });

  it("refuses the day after the horizon", () => {
    expect(day({ date: "2026-11-14" }).status).toBe("beyond_horizon");
  });
});

describe("closures", () => {
  it("reports a weekly closure as closed", () => {
    const closedMondays = alwaysOpen.map((h) =>
      h.dayOfWeek === 1 ? { ...h, isClosed: true } : h,
    );
    const result = day({ weeklyHours: closedMondays });
    expect(result.status).toBe("closed");
    expect(result.slots).toHaveLength(0);
  });

  it("reports a dated closure as a holiday, and carries the reason", () => {
    const result = day({
      exceptions: [
        { date: MONDAY, isClosed: true, openTime: null, closeTime: null, note: "Team training" },
      ],
    });
    expect(result.status).toBe("holiday");
    expect(result.note).toBe("Team training");
  });

  it("honours the shortened hours of a half-day exception", () => {
    const result = times(
      day({
        // The default `now` of 08:00 plus a two-hour lead would hide 09:00,
        // so wind the clock back — this test is about opening hours only.
        now: toInstant(MONDAY, "06:00", TZ),
        exceptions: [
          {
            date: MONDAY,
            isClosed: false,
            openTime: "09:00:00",
            closeTime: "14:00:00",
            note: "Christmas Eve",
          },
        ],
      }),
    );
    expect(result[0]).toBe("09:00");
    expect(result.at(-1)).toBe("13:00"); // 60-minute service, 14:00 close
  });
});

describe("DST", () => {
  // New York, 8 March 2026: 02:00 EST → 03:00 EDT. 02:00–02:59 never happens.
  const overnight: WeeklyHours[] = Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    isClosed: false,
    openTime: "00:00:00",
    closeTime: "23:00:00",
  }));

  const springForward = (service: ServiceRules = quick) =>
    times(
      getDayAvailability({
        date: "2026-03-08",
        service,
        rules: { ...rules, minLeadMinutes: 0 },
        weeklyHours: overnight,
        exceptions: [],
        busy: [],
        now: toInstant("2026-03-01", "09:00", TZ),
      }),
    );

  it("never offers a wall-clock time that does not exist", () => {
    const result = springForward();
    expect(result).toContain("01:45");
    expect(result).not.toContain("02:00");
    expect(result).not.toContain("02:15");
    expect(result).not.toContain("02:30");
    expect(result).not.toContain("02:45");
    expect(result).toContain("03:00");
  });

  it("keeps consecutive offered slots one real hour apart across the gap", () => {
    const slots = getDayAvailability({
      date: "2026-03-08",
      service: quick,
      rules: { ...rules, minLeadMinutes: 0 },
      weeklyHours: overnight,
      exceptions: [],
      busy: [],
      now: toInstant("2026-03-01", "09:00", TZ),
    }).slots;

    const before = slots.find((s) => s.time === "01:45")!;
    const after = slots.find((s) => s.time === "03:00")!;
    // 01:45 EST → 03:00 EDT is fifteen real minutes, not seventy-five.
    expect((after.start.getTime() - before.start.getTime()) / 60_000).toBe(15);
  });

  // New York, 1 November 2026: 02:00 EDT → 01:00 EST. 01:00–01:59 happens twice.
  it("offers an ambiguous wall-clock time exactly once", () => {
    const result = times(
      getDayAvailability({
        date: "2026-11-01",
        service: quick,
        rules: { ...rules, minLeadMinutes: 0 },
        weeklyHours: overnight,
        exceptions: [],
        busy: [],
        now: toInstant("2026-10-25", "09:00", TZ),
      }),
    );
    expect(result.filter((t) => t === "01:30")).toHaveLength(1);
  });

  it("keeps ordinary daytime hours unaffected on a transition day", () => {
    const result = times(
      getDayAvailability({
        date: "2026-03-08",
        service: cut,
        rules: { ...rules, minLeadMinutes: 0 },
        weeklyHours: alwaysOpen,
        exceptions: [],
        busy: [],
        now: toInstant("2026-03-01", "09:00", TZ),
      }),
    );
    expect(result[0]).toBe("10:00");
    expect(result.at(-1)).toBe("17:00");
  });
});

describe("range availability", () => {
  it("returns one entry per day, inclusive", () => {
    const range = getRangeAvailability({
      from: MONDAY,
      to: "2026-09-20",
      service: cut,
      rules,
      weeklyHours: alwaysOpen,
      exceptions: [],
      busy: [],
      now: NOW,
    });
    expect(range).toHaveLength(7);
    expect(range[0].date).toBe(MONDAY);
    expect(range[6].date).toBe("2026-09-20");
  });

  it("drops slot detail in summary mode but keeps the status", () => {
    const range = getRangeAvailability({
      from: MONDAY,
      to: "2026-09-16",
      service: cut,
      rules,
      weeklyHours: alwaysOpen,
      exceptions: [],
      busy: [],
      now: NOW,
      summaryOnly: true,
    });
    expect(range.every((d) => d.slots.length === 0)).toBe(true);
    expect(range.every((d) => d.status === "open")).toBe(true);
    expect(range.every((d) => d.bookable)).toBe(true);
  });

  it("marks each day with the right reason", () => {
    const closedMondays = alwaysOpen.map((h) =>
      h.dayOfWeek === 1 ? { ...h, isClosed: true } : h,
    );
    const range = getRangeAvailability({
      from: "2026-09-13",
      to: "2026-09-16",
      service: cut,
      rules,
      weeklyHours: closedMondays,
      exceptions: [
        { date: "2026-09-15", isClosed: true, openTime: null, closeTime: null, note: "Closed" },
      ],
      busy: [busy("2026-09-16", "09:00", "19:00")],
      now: NOW,
    });
    expect(range.map((d) => d.status)).toEqual([
      "past", // Sunday 13th
      "closed", // Monday 14th, weekly
      "holiday", // Tuesday 15th, exception
      "fully_booked", // Wednesday 16th
    ]);
  });
});

describe("findNextAvailableDate", () => {
  const base = {
    service: cut,
    rules,
    weeklyHours: alwaysOpen,
    exceptions: [],
    busy: [],
    now: NOW,
  };

  it("returns the starting date when it is already bookable", () => {
    expect(findNextAvailableDate({ ...base, from: MONDAY })).toBe(MONDAY);
  });

  it("skips over closed and fully booked days", () => {
    const result = findNextAvailableDate({
      ...base,
      from: MONDAY,
      exceptions: [
        { date: MONDAY, isClosed: true, openTime: null, closeTime: null, note: null },
        { date: "2026-09-15", isClosed: true, openTime: null, closeTime: null, note: null },
      ],
      busy: [busy("2026-09-16", "09:00", "19:00")],
    });
    expect(result).toBe("2026-09-17");
  });

  it("returns null when nothing is available inside the limit", () => {
    const closedWeek = alwaysOpen.map((h) => ({ ...h, isClosed: true }));
    expect(
      findNextAvailableDate({ ...base, from: MONDAY, weeklyHours: closedWeek, limitDays: 14 }),
    ).toBeNull();
  });
});

describe("validateSlot", () => {
  const base = {
    date: MONDAY,
    service: cut,
    rules,
    weeklyHours: alwaysOpen,
    exceptions: [],
    busy: [],
    now: NOW,
  };

  it("accepts a genuinely free slot and returns it", () => {
    const result = validateSlot({ ...base, time: "14:00" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.slot.start).toEqual(toInstant(MONDAY, "14:00", TZ));
      expect(result.slot.end).toEqual(toInstant(MONDAY, "15:10", TZ));
    }
  });

  it("rejects a slot taken since the customer loaded the page", () => {
    const result = validateSlot({
      ...base,
      time: "14:00",
      busy: [busy(MONDAY, "14:00", "15:00")],
    });
    expect(result).toEqual({ ok: false, reason: "conflict" });
  });

  it("rejects a time that isn't on the granularity grid", () => {
    expect(validateSlot({ ...base, time: "14:07" })).toEqual({
      ok: false,
      reason: "not_on_grid",
    });
  });

  it("rejects a time outside opening hours", () => {
    expect(validateSlot({ ...base, time: "07:00" })).toEqual({
      ok: false,
      reason: "outside_hours",
    });
    expect(validateSlot({ ...base, time: "17:30" })).toEqual({
      ok: false,
      reason: "outside_hours",
    });
  });

  it("rejects a slot inside the lead time", () => {
    expect(
      validateSlot({ ...base, time: "12:00", now: toInstant(MONDAY, "11:00", TZ) }),
    ).toEqual({ ok: false, reason: "too_soon" });
  });

  it("rejects a closed day", () => {
    expect(
      validateSlot({
        ...base,
        time: "14:00",
        exceptions: [
          { date: MONDAY, isClosed: true, openTime: null, closeTime: null, note: null },
        ],
      }),
    ).toEqual({ ok: false, reason: "closed" });
  });

  it("rejects a past date", () => {
    expect(validateSlot({ ...base, date: "2026-09-13", time: "14:00" })).toEqual({
      ok: false,
      reason: "past_date",
    });
  });

  it("rejects a date beyond the booking horizon", () => {
    expect(validateSlot({ ...base, date: "2026-11-14", time: "14:00" })).toEqual({
      ok: false,
      reason: "beyond_horizon",
    });
  });

  it("rejects a wall-clock time lost to a DST gap", () => {
    const overnight = alwaysOpen.map((h) => ({
      ...h,
      openTime: "00:00:00",
      closeTime: "23:00:00",
    }));
    expect(
      validateSlot({
        ...base,
        date: "2026-03-08",
        time: "02:30",
        weeklyHours: overnight,
        rules: { ...rules, minLeadMinutes: 0 },
        now: toInstant("2026-03-01", "09:00", TZ),
      }),
    ).toEqual({ ok: false, reason: "nonexistent_time" });
  });

  it("agrees with getDayAvailability on every slot it offers", () => {
    const offered = getDayAvailability({
      ...base,
      busy: [busy(MONDAY, "12:00", "13:00"), busy(MONDAY, "15:00", "15:30")],
    });
    for (const slot of offered.slots) {
      const result = validateSlot({
        ...base,
        time: slot.time,
        busy: [busy(MONDAY, "12:00", "13:00"), busy(MONDAY, "15:00", "15:30")],
      });
      expect(result.ok, `slot ${slot.time} should validate`).toBe(true);
    }
  });
});

describe("a realistic studio day", () => {
  // Sunday hours from the seed: 10:00–18:00 with a 13:00 lunch block.
  const sunday: WeeklyHours[] = [
    { dayOfWeek: 0, isClosed: false, openTime: "10:00:00", closeTime: "18:00:00" },
    ...Array.from({ length: 6 }, (_, i) => ({
      dayOfWeek: i + 1,
      isClosed: true,
      openTime: null,
      closeTime: null,
    })),
  ];
  const SUNDAY = "2026-09-20";

  it("threads a long service around lunch and two bookings", () => {
    const result = times(
      getDayAvailability({
        date: SUNDAY,
        service: long, // 180 + 20 minutes
        rules,
        weeklyHours: sunday,
        exceptions: [],
        busy: [
          busy(SUNDAY, "13:00", "13:45"), // lunch
          busy(SUNDAY, "16:00", "17:10"), // an existing cut
        ],
        now: toInstant("2026-09-19", "09:00", TZ),
      }),
    );
    // 180 minutes with the customer must fit before 18:00, avoid lunch, and
    // avoid the 16:00 booking — nothing can.
    expect(result).toEqual([]);
  });

  it("finds the gaps a short service can use on the same day", () => {
    const result = times(
      getDayAvailability({
        date: SUNDAY,
        service: quick, // 15 + 5 minutes
        rules,
        weeklyHours: sunday,
        exceptions: [],
        busy: [busy(SUNDAY, "13:00", "13:45"), busy(SUNDAY, "16:00", "17:10")],
        now: toInstant("2026-09-19", "09:00", TZ),
      }),
    );
    expect(result).toContain("12:30");
    expect(result).not.toContain("12:45"); // 12:45–13:05 hits lunch
    expect(result).toContain("13:45");
    expect(result).not.toContain("16:00");
    expect(result).toContain("17:15");
    expect(result.at(-1)).toBe("17:45"); // ends 18:00 for the customer
  });
});
