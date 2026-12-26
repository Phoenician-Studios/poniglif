import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import type { Database } from "./index";
import { card, cardSet, printing } from "./schema";

export const PRINTINGS_PER_PAGE = 60;

/** Longer than any card's name and number together. */
export const LONGEST_SEARCH = 100;

type PrintingSearch = {
  /** A card number, or any part of a name. Empty lists the whole catalog. */
  query: string;
  /** Counts from 1. */
  page?: number;
};

/** One version of a card, such as its parallel, with what a card tile shows. */
export type CatalogPrinting = {
  id: string;
  cardNumber: string;
  name: string;
  setCode: string;
  setName: string;
  rarity: string;
  variant: string;
  imageUrl: string | null;
};

export type PrintingSearchResult = {
  printings: CatalogPrinting[];
  /** On all pages together. */
  total: number;
};

/** Phones type curly apostrophes, so both kinds count as the same. */
const straightenApostrophes = (text: string) => text.replaceAll("’", "'");

/** A card number is searchable with and without its dash. */
const searchableText = sql`lower(replace(${card.name}, '’', '''') || ' ' || ${card.number} || ' ' || replace(${card.number}, '-', ''))`;

/** Not LIKE, because D1 refuses LIKE patterns over 50 bytes. */
const hasWord = (word: string) => sql`instr(${searchableText}, ${word}) > 0`;

/** The provider still has it. */
const isListed = isNull(printing.hiddenAt);

/** What a card tile shows, from printing, card and cardSet joined. */
export const printingColumns = {
  id: printing.id,
  cardNumber: card.number,
  name: card.name,
  setCode: cardSet.code,
  // D1 loses one of two columns with the same name in a batch.
  setName: sql<string>`${cardSet.name}`.as("set_name"),
  rarity: printing.rarity,
  variant: printing.variant,
  imageUrl: printing.imageRef,
};

/** By card number, and the regular version first. */
const printingOrder = [
  asc(card.number),
  sql`${printing.variant} <> 'Regular'`,
  asc(printing.variant),
  asc(printing.id),
];

/** Finds the printings whose name or card number has every word. */
export const searchPrintings = async (
  db: Database,
  { query, page = 1 }: PrintingSearch,
): Promise<PrintingSearchResult> => {
  const text = straightenApostrophes(query.trim().toLowerCase());
  if (text.length > LONGEST_SEARCH) return { printings: [], total: 0 };

  const words = text.split(/\s+/).filter(Boolean);
  const matches = and(isListed, ...words.map(hasWord));

  const [printings, counts] = await db.batch([
    db
      .select(printingColumns)
      .from(printing)
      .innerJoin(card, eq(card.number, printing.cardNumber))
      .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
      .where(matches)
      .orderBy(...printingOrder)
      .limit(PRINTINGS_PER_PAGE)
      .offset((page - 1) * PRINTINGS_PER_PAGE),
    db
      .select({ total: sql<number>`count(*)` })
      .from(printing)
      .innerJoin(card, eq(card.number, printing.cardNumber))
      .where(matches),
  ]);

  return { printings, total: counts[0]?.total ?? 0 };
};

export const findPrinting = async (
  db: Database,
  id: string,
): Promise<CatalogPrinting | undefined> => {
  const [found] = await db
    .select(printingColumns)
    .from(printing)
    .innerJoin(card, eq(card.number, printing.cardNumber))
    .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
    .where(eq(printing.id, id));
  return found;
};

/** Every version of a card, such as its regular one and its parallel. */
export const listPrintingsOfCard = (
  db: Database,
  cardNumber: string,
): Promise<CatalogPrinting[]> =>
  db
    .select(printingColumns)
    .from(printing)
    .innerJoin(card, eq(card.number, printing.cardNumber))
    .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
    .where(and(isListed, eq(printing.cardNumber, cardNumber)))
    .orderBy(...printingOrder);

/** One JSON value, because D1 takes at most 100 values per statement. */
const inList = (values: string[]) =>
  sql`(select value from json_each(${JSON.stringify(values)}))`;

/** Every English printing with one of these exact card numbers. */
export const listPrintingsWithNumbers = (
  db: Database,
  cardNumbers: string[],
): Promise<CatalogPrinting[]> =>
  db
    .select(printingColumns)
    .from(printing)
    .innerJoin(card, eq(card.number, printing.cardNumber))
    .innerJoin(cardSet, eq(cardSet.code, printing.setCode))
    .where(
      and(
        isListed,
        eq(printing.language, "en"),
        inArray(printing.cardNumber, inList(cardNumbers)),
      ),
    )
    .orderBy(...printingOrder);

export type CatalogSet = Pick<typeof cardSet.$inferSelect, "code" | "name">;

export const listSets = (db: Database): Promise<CatalogSet[]> =>
  db.select({ code: cardSet.code, name: cardSet.name }).from(cardSet);

/** Whether every one of these printings is in the catalog. */
export const hasPrintings = async (
  db: Database,
  ids: string[],
): Promise<boolean> => {
  const wanted = [...new Set(ids)];
  const [found] = await db
    .select({ total: sql<number>`count(*)` })
    .from(printing)
    .where(inArray(printing.id, inList(wanted)));
  return found?.total === wanted.length;
};
