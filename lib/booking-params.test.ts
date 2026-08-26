import { describe, expect, it } from "vitest";

import { readDateParam, readMonthParam, readTimeParam } from "./booking-params";

describe("readDateParam", () => {
  it("accepts a well-formed date", () => {
    expect(readDateParam("2026-09-14")).toBe("2026-09-14");
  });

  it.each([undefined, ["a", "b"], "", "2026-9-14", "14/09/2026", "2026-02-31"])(
    "rejects %p",
    (value) => {
      expect(readDateParam(value as string | string[] | undefined)).toBeNull();
    },
  );
});

describe("readMonthParam", () => {
  it("accepts YYYY-MM, as a person would type it", () => {
    expect(readMonthParam("2026-09")).toBe("2026-09-01");
  });

  it("accepts YYYY-MM-DD, as the calendar's own links carry it", () => {
    // This is the case that used to break: the calendar links with a full
    // date, and appending "-01" to it produced "2026-09-01-01".
    expect(readMonthParam("2026-09-01")).toBe("2026-09-01");
  });

  it("normalises any day of the month to the first", () => {
    expect(readMonthParam("2026-09-23")).toBe("2026-09-01");
  });

  it.each([undefined, "", "2026", "2026-13", "not-a-month", "2026-09-01-01"])(
    "rejects %p",
    (value) => {
      expect(readMonthParam(value as string | undefined)).toBeNull();
    },
  );
});

describe("readTimeParam", () => {
  it("accepts a 24-hour time", () => {
    expect(readTimeParam("14:30")).toBe("14:30");
  });

  it.each([undefined, "2:30 PM", "24:00", "14:60", "1430"])(
    "rejects %p",
    (value) => {
      expect(readTimeParam(value as string | undefined)).toBeNull();
    },
  );
});
