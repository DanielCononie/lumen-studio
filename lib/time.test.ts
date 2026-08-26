import { describe, expect, it } from "vitest";

import {
  addDays,
  addMonths,
  diffDays,
  eachDay,
  endOfMonth,
  formatDateFull,
  formatDateLong,
  formatTime,
  formatWallTime,
  fromMinutes,
  overlaps,
  startOfMonth,
  toInstant,
  toMinutes,
  toPlainDate,
  toZoned,
  wallTimeExists,
  weekday,
  zoneAbbreviation,
} from "./time";

const NY = "America/New_York";
const LONDON = "Europe/London";
const KOLKATA = "Asia/Kolkata"; // UTC+5:30 — catches half-hour offset bugs
const PHOENIX = "America/Phoenix"; // no DST at all

describe("plain dates", () => {
  it("adds days across a month boundary", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("adds days across a leap day", () => {
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
    expect(addDays("2028-02-29", 1)).toBe("2028-03-01");
  });

  it("adds days across a DST boundary without drifting", () => {
    // 8 March 2026 is spring-forward in New York. A naive local-time
    // implementation returns 08 March again here, because 24h lands at 23:00.
    expect(addDays("2026-03-07", 1)).toBe("2026-03-08");
    expect(addDays("2026-03-08", 1)).toBe("2026-03-09");
    expect(addDays("2026-11-01", 1)).toBe("2026-11-02");
  });

  it("clamps the day when adding months", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-03-31", -1)).toBe("2026-02-28");
  });

  it("computes month bounds", () => {
    expect(startOfMonth("2026-09-14")).toBe("2026-09-01");
    expect(endOfMonth("2026-09-14")).toBe("2026-09-30");
    expect(endOfMonth("2028-02-10")).toBe("2028-02-29");
  });

  it("reports weekday with Sunday as 0", () => {
    expect(weekday("2026-09-13")).toBe(0); // Sunday
    expect(weekday("2026-09-14")).toBe(1); // Monday
    expect(weekday("2026-09-19")).toBe(6); // Saturday
  });

  it("counts days between dates", () => {
    expect(diffDays("2026-09-14", "2026-09-21")).toBe(7);
    expect(diffDays("2026-09-21", "2026-09-14")).toBe(-7);
    expect(diffDays("2026-03-07", "2026-03-09")).toBe(2); // spans spring-forward
  });

  it("enumerates an inclusive range", () => {
    expect(eachDay("2026-09-14", "2026-09-17")).toEqual([
      "2026-09-14",
      "2026-09-15",
      "2026-09-16",
      "2026-09-17",
    ]);
  });

  it("rejects malformed input rather than guessing", () => {
    expect(() => addDays("14/09/2026", 1)).toThrow(RangeError);
    expect(() => toMinutes("2:30pm")).toThrow(RangeError);
  });
});

describe("wall times", () => {
  it("round-trips minutes", () => {
    expect(toMinutes("14:30")).toBe(870);
    expect(fromMinutes(870)).toBe("14:30");
    expect(fromMinutes(0)).toBe("00:00");
    expect(toMinutes("09:05")).toBe(545);
  });

  it("formats for display", () => {
    expect(formatWallTime("00:00")).toBe("12:00 AM");
    expect(formatWallTime("09:30")).toBe("9:30 AM");
    expect(formatWallTime("12:00")).toBe("12:00 PM");
    expect(formatWallTime("18:45")).toBe("6:45 PM");
  });
});

describe("toInstant", () => {
  it("resolves a summer wall time in New York (UTC-4)", () => {
    expect(toInstant("2026-07-15", "09:00", NY).toISOString()).toBe(
      "2026-07-15T13:00:00.000Z",
    );
  });

  it("resolves a winter wall time in New York (UTC-5)", () => {
    expect(toInstant("2026-01-15", "09:00", NY).toISOString()).toBe(
      "2026-01-15T14:00:00.000Z",
    );
  });

  it("handles a half-hour offset", () => {
    expect(toInstant("2026-07-15", "09:00", KOLKATA).toISOString()).toBe(
      "2026-07-15T03:30:00.000Z",
    );
  });

  it("handles a zone with no DST", () => {
    expect(toInstant("2026-01-15", "09:00", PHOENIX).toISOString()).toBe(
      "2026-01-15T16:00:00.000Z",
    );
    expect(toInstant("2026-07-15", "09:00", PHOENIX).toISOString()).toBe(
      "2026-07-15T16:00:00.000Z",
    );
  });

  it("round-trips every hour of an ordinary day", () => {
    for (let hour = 0; hour < 24; hour++) {
      const time = `${String(hour).padStart(2, "0")}:00`;
      const zoned = toZoned(toInstant("2026-09-14", time, NY), NY);
      expect(zoned.date).toBe("2026-09-14");
      expect(zoned.time).toBe(time);
    }
  });
});

describe("DST — spring forward", () => {
  // New York, 8 March 2026: 02:00 EST jumps to 03:00 EDT. 02:00–02:59 is a gap.
  it("keeps times before the gap on the pre-transition offset", () => {
    expect(toInstant("2026-03-08", "01:30", NY).toISOString()).toBe(
      "2026-03-08T06:30:00.000Z", // UTC-5
    );
  });

  it("keeps times after the gap on the post-transition offset", () => {
    expect(toInstant("2026-03-08", "03:30", NY).toISOString()).toBe(
      "2026-03-08T07:30:00.000Z", // UTC-4
    );
  });

  it("reports non-existent wall times as non-existent", () => {
    expect(wallTimeExists("2026-03-08", "01:30", NY)).toBe(true);
    expect(wallTimeExists("2026-03-08", "02:00", NY)).toBe(false);
    expect(wallTimeExists("2026-03-08", "02:30", NY)).toBe(false);
    expect(wallTimeExists("2026-03-08", "03:00", NY)).toBe(true);
  });

  it("treats an ordinary day as having no gap", () => {
    expect(wallTimeExists("2026-03-09", "02:30", NY)).toBe(true);
  });

  it("handles the London transition too (01:00 → 02:00 on 29 March 2026)", () => {
    expect(wallTimeExists("2026-03-29", "01:30", LONDON)).toBe(false);
    expect(wallTimeExists("2026-03-29", "02:30", LONDON)).toBe(true);
  });
});

describe("DST — fall back", () => {
  // New York, 1 November 2026: 02:00 EDT falls back to 01:00 EST.
  // 01:00–01:59 happens twice.
  it("resolves an ambiguous wall time to its first occurrence", () => {
    expect(toInstant("2026-11-01", "01:30", NY).toISOString()).toBe(
      "2026-11-01T05:30:00.000Z", // UTC-4, the earlier of the two
    );
  });

  it("still considers an ambiguous wall time to exist", () => {
    expect(wallTimeExists("2026-11-01", "01:30", NY)).toBe(true);
  });

  it("resolves times after the transition on standard time", () => {
    expect(toInstant("2026-11-01", "09:00", NY).toISOString()).toBe(
      "2026-11-01T14:00:00.000Z", // UTC-5
    );
  });

  it("makes the fall-back day 25 hours long", () => {
    const midnight = toInstant("2026-11-01", "00:00", NY);
    const nextMidnight = toInstant("2026-11-02", "00:00", NY);
    expect((nextMidnight.getTime() - midnight.getTime()) / 3_600_000).toBe(25);
  });

  it("makes the spring-forward day 23 hours long", () => {
    const midnight = toInstant("2026-03-08", "00:00", NY);
    const nextMidnight = toInstant("2026-03-09", "00:00", NY);
    expect((nextMidnight.getTime() - midnight.getTime()) / 3_600_000).toBe(23);
  });
});

describe("reading instants back", () => {
  it("reports the business date, not the server's date", () => {
    // 03:30 UTC on 15 September is still 14 September in New York.
    const instant = new Date("2026-09-15T03:30:00.000Z");
    expect(toPlainDate(instant, NY)).toBe("2026-09-14");
    expect(toPlainDate(instant, LONDON)).toBe("2026-09-15");
    expect(toPlainDate(instant, KOLKATA)).toBe("2026-09-15");
  });

  it("normalises midnight to hour 0", () => {
    const zoned = toZoned(toInstant("2026-09-14", "00:00", NY), NY);
    expect(zoned.time).toBe("00:00");
    expect(zoned.minutes).toBe(0);
  });
});

describe("overlap", () => {
  const at = (iso: string) => new Date(iso);

  it("treats ranges as half-open so back-to-back bookings fit", () => {
    const aStart = at("2026-09-14T13:00:00Z");
    const aEnd = at("2026-09-14T14:00:00Z");
    expect(overlaps(aStart, aEnd, aEnd, at("2026-09-14T15:00:00Z"))).toBe(false);
    expect(overlaps(at("2026-09-14T12:00:00Z"), aStart, aStart, aEnd)).toBe(false);
  });

  it("detects partial and full containment", () => {
    const aStart = at("2026-09-14T13:00:00Z");
    const aEnd = at("2026-09-14T14:00:00Z");
    expect(
      overlaps(aStart, aEnd, at("2026-09-14T13:30:00Z"), at("2026-09-14T14:30:00Z")),
    ).toBe(true);
    expect(
      overlaps(aStart, aEnd, at("2026-09-14T13:15:00Z"), at("2026-09-14T13:45:00Z")),
    ).toBe(true);
    expect(
      overlaps(aStart, aEnd, at("2026-09-14T12:00:00Z"), at("2026-09-14T15:00:00Z")),
    ).toBe(true);
  });
});

describe("formatting", () => {
  it("formats an instant in the business zone, not the server zone", () => {
    const instant = new Date("2026-09-14T13:00:00.000Z");
    expect(formatTime(instant, NY)).toBe("9:00 AM");
    expect(formatTime(instant, LONDON)).toBe("2:00 PM");
  });

  it("formats a plain date without shifting it", () => {
    expect(formatDateLong("2026-09-14", NY)).toBe("Monday, September 14");
    expect(formatDateLong("2026-01-01", NY)).toBe("Thursday, January 1");
  });

  it("includes the weekday and year in the full date", () => {
    // The weekday is what people navigate by on an appointment confirmation.
    expect(formatDateFull("2026-08-29", NY)).toBe("Saturday, August 29, 2026");
    expect(formatDateFull("2026-01-01", NY)).toBe("Thursday, January 1, 2026");
  });

  it("reports the correct zone abbreviation either side of a transition", () => {
    expect(zoneAbbreviation(new Date("2026-01-15T12:00:00Z"), NY)).toBe("EST");
    expect(zoneAbbreviation(new Date("2026-07-15T12:00:00Z"), NY)).toBe("EDT");
  });
});
