import { MOST_IMPORT_ROWS } from "@poniglif/core";
import type { CatalogPrinting, CatalogSet } from "@poniglif/db";
import { z } from "zod";
import { newPurchase } from "./purchase-rules";

/* The rules for importing a file. The browser reads the file itself. */

const fingerprint = z
  .string()
  .regex(/^[0-9a-f]{64}$/, "Send the file’s SHA-256 as 64 hex digits.");
const rowCount = z.int().min(0).max(1_000_000);
const TOO_MANY = "Send 2,000 rows or fewer.";

const importRow = z.object({
  /** Its place in the file, to tell the collector which one it is. */
  row: z.int().min(1),
  cardNumber: z.string().min(1).max(40),
  /** These three can be empty, when the file doesn't say. */
  name: z.string().max(200).default(""),
  printing: z.string().max(100).default(""),
  set: z.string().max(200).default(""),
});
export type ImportRow = z.output<typeof importRow>;

export const importPreview = z.object({
  fingerprint,
  rows: z.array(importRow).max(MOST_IMPORT_ROWS, TOO_MANY),
});

export const newImport = z.object({
  fingerprint,
  purchases: z
    .array(newPurchase)
    .min(1, "Send at least one row.")
    .max(MOST_IMPORT_ROWS, TOO_MANY),
  unmatchedRows: rowCount.default(0),
  skippedRows: rowCount.default(0),
  /** To import a file once more, send the `importedAt` you got for it. */
  knownImportAt: z.iso
    .datetime()
    .transform((text) => new Date(text))
    .nullable()
    .default(null),
});

/** The printing a row matches, or why it doesn't match exactly one. */
export type RowMatch = { row: number } & (
  { printingId: string; reason?: undefined } | { reason: string }
);

/** What the preview answers. */
export type ImportPreview = {
  /** When this collector imported the same file before, or null. */
  importedAt: string | null;
  rows: RowMatch[];
  /** Every printing in the matches, once. */
  printings: CatalogPrinting[];
};

const CARD_NUMBER = /^([A-Z]+)0*(\d*?)-?0*(\d{1,3})$/;

/** Writes "OP1-25" the way cards do, as "OP01-025". */
export const usualCardNumber = (text: string): string | undefined => {
  const compact = text
    .toUpperCase()
    .replaceAll(/[–—−]/g, "-")
    .replaceAll(/[\s_]/g, "");
  // Without a dash, the last three digits are the card.
  const dashed = compact.includes("-")
    ? compact
    : compact.replace(/(\d{3})$/, "-$1");
  const [, letters, set, card] = CARD_NUMBER.exec(dashed) ?? [];
  if (!letters || !card) return undefined;
  return `${letters}${set ? set.padStart(2, "0") : ""}-${card.padStart(3, "0")}`;
};

const simplify = (text: string) =>
  text.toLowerCase().replaceAll(/[^\p{L}\p{N}]/gu, "");

const PRINTING_NAMES: Record<string, string> = {
  normal: "regular",
  base: "regular",
  standard: "regular",
  altart: "alternateart",
  reprinted: "reprint",
};
const printingKey = (text: string) => {
  const key = simplify(text);
  return PRINTING_NAMES[key] ?? key;
};

const wordsOf = (name: string) =>
  name.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [];

/** Lists differ in how they write names, so one shared word is enough. */
const couldBeSameName = (first: string, second: string) => {
  const words = new Set(wordsOf(first));
  return words.size === 0 || wordsOf(second).some((word) => words.has(word));
};

const listOf = (items: string[]) =>
  new Intl.ListFormat("en-GB", { type: "conjunction" }).format(items);

type Catalog = {
  /** All printings of the numbers in the rows, and of the usual spellings. */
  printings: CatalogPrinting[];
  sets: CatalogSet[];
};

/** Finds the one printing each row means. Never picks between several. */
export const matchRows = (
  rows: ImportRow[],
  { printings, sets }: Catalog,
): RowMatch[] => {
  const byNumber = new Map<string, CatalogPrinting[]>();
  for (const printing of printings) {
    const others = byNumber.get(printing.cardNumber) ?? [];
    byNumber.set(printing.cardNumber, [...others, printing]);
  }

  // A set goes by its code or its name.
  const setKeys = sets.map((set) => ({
    ...set,
    keys: [simplify(set.code), simplify(set.name)],
  }));

  const findPrinting = (
    row: ImportRow,
  ): { printingId: string } | { reason: string } => {
    const ofNumber = byNumber.get(row.cardNumber);
    if (!ofNumber) {
      const usual = usualCardNumber(row.cardNumber);
      const hint =
        usual && byNumber.has(usual) ? ` Did you mean ${usual}?` : "";
      return { reason: `No card has this number.${hint}` };
    }
    const [first] = ofNumber;
    if (!couldBeSameName(row.name, first!.name)) {
      return { reason: `This number is ${first!.name}, not ${row.name}.` };
    }

    // Set names differ between lists, so one we don't know says nothing.
    const setKey = simplify(row.set);
    const namedSets = setKeys.filter(({ keys }) => keys.includes(setKey));
    const inSet =
      namedSets.length > 0
        ? ofNumber.filter(({ setCode }) =>
            namedSets.some(({ code }) => code === setCode),
          )
        : ofNumber;
    if (inSet.length === 0) {
      return {
        reason: `We don’t know a printing of this number in ${namedSets[0]!.name}.`,
      };
    }

    const wanted = printingKey(row.printing);
    const matches = wanted
      ? inSet.filter(({ variant }) => printingKey(variant) === wanted)
      : inSet;
    if (matches.length === 0) {
      const known = [...new Set(inSet.map(({ variant }) => variant))];
      return {
        reason: `This number has no “${row.printing}” printing. We know ${listOf(known)}.`,
      };
    }
    if (matches.length === 1) return { printingId: matches[0]!.id };
    return {
      reason: wanted
        ? `This number has ${matches.length} ${matches[0]!.variant} printings and the file doesn’t say which set.`
        : `This number has ${matches.length} printings and the file doesn’t say which one.`,
    };
  };

  return rows.map((row) => ({ row: row.row, ...findPrinting(row) }));
};
