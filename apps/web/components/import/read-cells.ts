import {
  HIGHEST_COST_CENTS,
  MOST_COPIES,
  formatDate,
  parseUsd,
} from "@poniglif/core";
import type { CardCondition } from "@poniglif/db";

/* Reads one field of a file. A reason says why it can't be used. */

export type Read<Value> =
  { value: Value; reason?: undefined } | { value?: undefined; reason: string };

export const readCopies = (text: string): Read<number> => {
  if (!text) return { reason: "The number of copies is missing." };
  const copies = /^\d+(\.0+)?$/.test(text) ? Number(text) : 0;
  if (copies < 1) {
    return {
      reason: `“${text}” isn’t a number of copies. Use a whole number of 1 or more.`,
    };
  }
  return copies > MOST_COPIES
    ? { reason: "One row can have at most 10,000 copies." }
    : { value: copies };
};

/** An average can have more than two decimals, so it's rounded to a cent. */
const roundToCents = (text: string) =>
  /^\$?\s*[\d,]*\.\d{3,}$/.test(text)
    ? Number(text.replaceAll(/[$,\s]/g, "")).toFixed(2)
    : text;

/** Null means unknown, and 0 means a gift or a pull. */
export const readCost = (text: string): Read<number | null> => {
  if (!text) return { value: null };
  const cents = parseUsd(roundToCents(text));
  if (cents === undefined) {
    return {
      reason: `The Cost “${text}” isn’t an amount in US dollars, like 12.50.`,
    };
  }
  return cents > HIGHEST_COST_CENTS
    ? { reason: "The Cost per copy can be at most $1,000,000." }
    : { value: cents };
};

const MONTHS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

type DateParts = { year: string; month: string | number; day: string };

/** A date like 2026-06-02, 6/2/2026 or Jun 2, 2026. A time after it is ignored. */
const findDate = (text: string): DateParts | undefined => {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[T\s])/.exec(text);
  if (iso) return { year: iso[1]!, month: iso[2]!, day: iso[3]! };

  // Month first, as spreadsheets in the US write it.
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?:$|,?\s)/.exec(text);
  if (us) {
    const year = us[3]!.length === 2 ? `20${us[3]}` : us[3]!;
    return { year, month: us[1]!, day: us[2]! };
  }

  const words = /^([a-z]{3})[a-z]*\.? (\d{1,2}),? (\d{4})(?:$|,?\s)/i.exec(
    text,
  );
  return words
    ? {
        year: words[3]!,
        month: MONTHS.indexOf(words[1]!.toLowerCase()) + 1,
        day: words[2]!,
      }
    : undefined;
};

const toPlain = ({ year, month, day }: DateParts) =>
  [year, String(month).padStart(2, "0"), day.padStart(2, "0")].join("-");

const isRealDate = (date: string) => {
  const time = Date.parse(`${date}T00:00:00Z`);
  // February 30 would otherwise turn into March 2.
  return (
    !Number.isNaN(time) && new Date(time).toISOString().slice(0, 10) === date
  );
};

/** Null means the file has none. */
export const readDate = (text: string, today: string): Read<string | null> => {
  if (!text) return { value: null };
  const parts = findDate(text);
  const date = parts && toPlain(parts);
  if (!date || !isRealDate(date)) {
    return {
      reason: `We can’t read the date “${text}”. Write it like 2026-06-30.`,
    };
  }
  return date > today
    ? { reason: `The date ${formatDate(date)} is in the future.` }
    : { value: date };
};

const CONDITIONS: Record<string, CardCondition> = {
  "": "near_mint",
  mint: "near_mint",
  nm: "near_mint",
  nearmint: "near_mint",
  lp: "lightly_played",
  lightlyplayed: "lightly_played",
  mp: "moderately_played",
  moderatelyplayed: "moderately_played",
  hp: "heavily_played",
  heavilyplayed: "heavily_played",
  dmg: "damaged",
  damaged: "damaged",
};

export const readCondition = (text: string): Read<CardCondition> => {
  const name = text.toLowerCase().replaceAll(/[^a-z]/g, "");
  // Some lists write "Near Mint Foil".
  const value =
    CONDITIONS[name] ?? CONDITIONS[name.replace(/(holo)?foil$/, "")];
  return value
    ? { value }
    : { reason: `We don’t know the condition “${text}”.` };
};
