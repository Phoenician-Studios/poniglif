import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  formatDate,
  formatRecentDate,
  toPlainDate,
  latestDayAnywhere,
} from "./dates";

describe("plain dates", () => {
  it("uses the day it is in UTC", () => {
    expect(toPlainDate(new Date("2026-12-24T23:59:59Z"))).toBe("2026-12-24");
  });

  it("adds days across months, years and leap days", () => {
    expect(addDays("2026-12-24", -30)).toBe("2026-11-24");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2028-02-28", 1)).toBe("2028-02-29");
  });

  it("counts the days between two dates", () => {
    expect(daysBetween("2026-11-24", "2026-12-24")).toBe(30);
    expect(daysBetween("2026-12-24", "2026-12-23")).toBe(-1);
  });

  it("shows the year only when it helps", () => {
    expect(formatDate("2026-12-04")).toBe("Dec 4, 2026");
    expect(formatRecentDate("2026-12-04", "2026-12-24")).toBe("Dec 4");
    expect(formatRecentDate("2026-12-04", "2027-01-02")).toBe("Dec 4, 2026");
  });

  it.each(["2026-02-30", "yesterday", ""])("rejects %j", (date) => {
    expect(() => addDays(date, 1)).toThrow(RangeError);
  });
});

describe("latestDayAnywhere", () => {
  it("is tomorrow in UTC once Kiribati has reached it", () => {
    expect(latestDayAnywhere(new Date("2026-12-24T09:59:59Z"))).toBe(
      "2026-12-24",
    );
    expect(latestDayAnywhere(new Date("2026-12-24T10:00:00Z"))).toBe(
      "2026-12-25",
    );
  });
});
