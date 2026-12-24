import { UnclosedQuoteError, parseCsv } from "@poniglif/core";
import type { PurchaseDetails } from "@poniglif/db";
import type { ImportRow } from "../../server/import-rules";
import {
  type Read,
  readCondition,
  readCopies,
  readCost,
  readDate,
} from "./read-cells";

/*
 * Reads a collector's CSV file in the browser: our own template, a Collectr
 * export, or any list with columns named like one of these. Collectr doesn't
 * publish its format, so its column names come from what other tools read.
 */

const COLUMNS = {
  cardNumber: ["cardnumber", "cardno", "number"],
  name: ["productname", "cardname", "name"],
  printing: ["printing", "variance", "variant"],
  set: ["set", "setname", "setcode"],
  copies: ["copies", "quantity", "qty"],
  cost: ["costpercopy", "averagecostpaid", "averagecost", "cost"],
  date: ["date", "purchasedate", "datepurchased", "dateadded"],
  condition: ["condition", "cardcondition"],
  category: ["category", "game"],
  grade: ["grade"],
  language: ["language"],
  watchlist: ["watchlist"],
} as const;

type Column = keyof typeof COLUMNS;
type Cells = Record<Column, string>;

/** Rows we don't track. They're counted, not reported one by one. */
export type SkipReason =
  "game" | "watched" | "graded" | "japanese" | "language";
export type Skipped = Partial<Record<SkipReason, number>>;

type FoundCard = Pick<ImportRow, "row" | "cardNumber" | "name">;

/** A row whose own fields are fine. The server still has to find the card. */
export type ReadyToMatch = ImportRow &
  Omit<PurchaseDetails, "purchasedOn"> & {
    /** Null means the file has no date. */
    purchasedOn: string | null;
  };
export type RowProblem = FoundCard & { reason: string };

export type ReadFile =
  | { error: string }
  | {
      error?: undefined;
      rows: ReadyToMatch[];
      problems: RowProblem[];
      skipped: Skipped;
    };

const simplify = (text: string) =>
  text.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, "");

const UNGRADED = ["", "ungraded", "raw", "none", "no", "na", "0"];
const GRADED_CONDITION = /\b(PSA|BGS|CGC|SGC|TAG|ACE)\s*\d/i;
const ENGLISH = ["", "en", "eng", "english"];
const JAPANESE = ["ja", "jp", "jpn", "japanese"];

const skipReasonOf = (cells: Cells): SkipReason | undefined => {
  const { category, watchlist, grade, condition, set, name } = cells;
  const game = simplify(category);
  const language = simplify(cells.language);

  if (game && !game.includes("onepiece")) return "game";
  if (["true", "yes", "1"].includes(simplify(watchlist))) return "watched";
  if (!UNGRADED.includes(simplify(grade)) || GRADED_CONDITION.test(condition)) {
    return "graded";
  }
  if (
    JAPANESE.includes(language) ||
    [category, set, name].some((text) => /\bjapanese\b|\((JP|JA)\)/i.test(text))
  ) {
    return "japanese";
  }
  return ENGLISH.includes(language) ? undefined : "language";
};

/** How a card shines, which says nothing about which printing it is. */
const FINISHES = ["normal", "foil", "holofoil", "holo", "nonfoil"];

/** Collectr names a printing after the card, as in "Tobin Reed (002) (Parallel)". */
const readCollectrName = ({ name, printing }: Cells) => {
  const extras = [...name.matchAll(/\(([^)]*)\)/g)]
    .map(([, extra]) => extra!.trim())
    .filter((extra) => extra && !/^[A-Z]*\d*-?\d+$/i.test(extra));
  const variance = FINISHES.includes(simplify(printing)) ? "" : printing;

  return {
    name: name.replaceAll(/\s*\([^)]*\)/g, "").trim(),
    printing: extras.join(" ") || variance,
  };
};

type RowResult = { card: ReadyToMatch } | { problem: RowProblem };

const readRow = (
  cells: Cells,
  row: number,
  isCollectr: boolean,
  today: string,
): RowResult => {
  const { name, printing } = isCollectr ? readCollectrName(cells) : cells;
  const found = {
    row,
    cardNumber: cells.cardNumber.toUpperCase().slice(0, 40),
    name: name.slice(0, 200),
  };
  const copies = readCopies(cells.copies);
  const cost = readCost(cells.cost);
  const purchasedOn = readDate(cells.date, today);
  const condition = readCondition(cells.condition);

  const reasons = [
    found.cardNumber ? undefined : "This row has no card number.",
    ...[copies, cost, purchasedOn, condition].map(
      ({ reason }: Read<unknown>) => reason,
    ),
  ].filter((reason) => reason !== undefined);
  if (reasons.length > 0) {
    return { problem: { ...found, reason: reasons.join(" ") } };
  }

  return {
    card: {
      ...found,
      printing: printing.slice(0, 100),
      set: cells.set.slice(0, 200),
      quantity: copies.value!,
      // Collectr may write 0 for a Cost nobody entered. Calling that free would
      // show a profit that isn't there, so it counts as unknown.
      costCents: (isCollectr && cost.value === 0 ? null : cost.value) ?? null,
      purchasedOn: purchasedOn.value ?? null,
      condition: condition.value!,
    },
  };
};

const TEMPLATE_HINT = "Start from our template or a Collectr export.";

const parse = (text: string): { rows: string[][] } | { error: string } => {
  try {
    return { rows: parseCsv(text) };
  } catch (error) {
    if (!(error instanceof UnclosedQuoteError)) throw error;
    return {
      error: `Row ${error.row} has a quotation mark that never closes. Fix it and try again.`,
    };
  }
};

/** `today` is the date where the collector is. */
export const readImportFile = (text: string, today: string): ReadFile => {
  const parsed = parse(text);
  if ("error" in parsed) return parsed;
  const { rows } = parsed;
  const isBlank = (row: string[]) => row.every((field) => !field);

  const headerAt = rows.findIndex((row) => !isBlank(row));
  const titles = (rows[headerAt] ?? []).map(simplify);
  const placeOf = (column: Column) => {
    const title = COLUMNS[column].find((known) => titles.includes(known));
    return title === undefined ? -1 : titles.indexOf(title);
  };
  const places = Object.fromEntries(
    Object.keys(COLUMNS).map((column) => [column, placeOf(column as Column)]),
  ) as Record<Column, number>;
  if (places.cardNumber < 0 || places.copies < 0) {
    const missing =
      places.cardNumber < 0 ? "“Card number”" : "“Copies” or “Quantity”";
    return { error: `This file has no ${missing} column. ${TEMPLATE_HINT}` };
  }

  const isCollectr = ["averagecostpaid", "portfolioname"].some((title) =>
    titles.includes(title),
  );
  const result = {
    rows: [] as ReadyToMatch[],
    problems: [] as RowProblem[],
    skipped: {} as Skipped,
  };
  rows.forEach((row, index) => {
    if (index <= headerAt || isBlank(row)) return;
    const cells = Object.fromEntries(
      Object.entries(places).map(([column, place]) => [
        column,
        row[place] ?? "",
      ]),
    ) as Cells;

    const skipReason = skipReasonOf(cells);
    if (skipReason) {
      result.skipped[skipReason] = (result.skipped[skipReason] ?? 0) + 1;
      return;
    }
    const read = readRow(cells, index + 1, isCollectr, today);
    if ("card" in read) result.rows.push(read.card);
    else result.problems.push(read.problem);
  });

  const isEmpty = rows.slice(headerAt + 1).every(isBlank);
  return isEmpty
    ? { error: "This file has no cards in it, only the column names." }
    : result;
};
