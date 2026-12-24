const DAY_MS = 86_400_000;

/** Plain dates, such as "2026-12-24", without a time or a time zone. */
const toTime = (date: string): number => {
  const time = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(time) || toPlainDate(new Date(time)) !== date) {
    throw new RangeError(`Expected a date like 2026-12-24, got ${date}`);
  }
  return time;
};

/** The day it is in UTC. */
export const toPlainDate = (time: Date): string =>
  time.toISOString().slice(0, 10);

/** Kiribati gets each new day first, 14 hours before UTC. */
const FIRST_ZONE_MS = 14 * 3_600_000;

/**
 * The newest date it already is somewhere. The server doesn't know where a
 * collector is, so only a later date than this is in the future for everyone.
 */
export const latestDayAnywhere = (now: Date): string =>
  toPlainDate(new Date(now.getTime() + FIRST_ZONE_MS));

export const addDays = (date: string, days: number): string =>
  toPlainDate(new Date(toTime(date) + days * DAY_MS));

export const daysBetween = (from: string, to: string): number =>
  (toTime(to) - toTime(from)) / DAY_MS;

const shortDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

const longDate = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

/** Such as "Dec 24, 2026". */
export const formatDate = (date: string): string =>
  longDate.format(toTime(date));

/** Such as "Dec 24", with the year only if it isn't the same as today's. */
export const formatRecentDate = (date: string, today: string): string =>
  date.slice(0, 4) === today.slice(0, 4)
    ? shortDate.format(toTime(date))
    : formatDate(date);
