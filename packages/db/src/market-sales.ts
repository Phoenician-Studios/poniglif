import { and, desc, eq, gte, inArray, isNull, lte, sql } from "drizzle-orm";
import { inList } from "./in-list";
import type { Database } from "./index";
import { marketSale, printing, salesCheck } from "./schema";

export type PrintingSale = {
  id: string;
  printingId: string;
  priceCents: number;
  /** A plain date, such as "2026-12-24". */
  soldOn: string;
};

/**
 * The day to work out a card's prices for, from a query that joins salesCheck.
 * It's the last day its sales were gathered, so a price stays as it was while
 * the provider is down. Cards that were never checked have today's price.
 */
export const pricedOnFor = (today: string) =>
  sql<string>`min(coalesce(${salesCheck.checkedOn}, ${today}), ${today})`;

export type RecentSale = Omit<PrintingSale, "id"> & {
  /** The day to work out the price for: when sales were last gathered. */
  pricedOn: string;
};

/** The day to work out one card's prices for. */
export const findPricedOn = async (
  db: Database,
  cardNumber: string,
  today: string,
): Promise<string> => {
  const [check] = await db
    .select({ pricedOn: pricedOnFor(today) })
    .from(salesCheck)
    .where(eq(salesCheck.cardNumber, cardNumber));
  return check?.pricedOn ?? today;
};

type SalesOfCard = {
  cardNumber: string;
  today: string;
  /** How many days of sales to get. */
  days: number;
  /** For a printing that hasn't sold for longer: days before its last sale. */
  daysBeforeLast: number;
};

/** The market's sales of every printing of a card, newest first. */
export const listMarketSales = (
  db: Database,
  { cardNumber, today, days, daysBeforeLast }: SalesOfCard,
): Promise<PrintingSale[]> => {
  const printings = db
    .select({ id: printing.id })
    .from(printing)
    .where(eq(printing.cardNumber, cardNumber));
  const lastSoldOn = sql`(select max(latest.sold_on) from ${marketSale} as latest where latest.printing_id = ${marketSale.printingId} and latest.sold_on <= ${today})`;

  return db
    .select({
      id: marketSale.id,
      printingId: marketSale.printingId,
      priceCents: marketSale.priceCents,
      soldOn: marketSale.soldOn,
    })
    .from(marketSale)
    .where(
      and(
        inArray(marketSale.printingId, printings),
        lte(marketSale.soldOn, today),
        sql`${marketSale.soldOn} >= min(date(${today}, ${`-${days} days`}), date(${lastSoldOn}, ${`-${daysBeforeLast} days`}))`,
      ),
    )
    .orderBy(desc(marketSale.soldOn), marketSale.id);
};

type RecentSalesOfCards = {
  cardNumbers: string[];
  today: string;
  /** How many days of sales to get. */
  days: number;
};

/**
 * The sales behind the Current Prices of these cards, for every printing that
 * the provider still lists.
 */
export const listRecentSalesOfCards = (
  db: Database,
  { cardNumbers, today, days }: RecentSalesOfCards,
): Promise<(RecentSale & { cardNumber: string })[]> => {
  const pricedOn = pricedOnFor(today);
  return db
    .select({
      cardNumber: printing.cardNumber,
      printingId: marketSale.printingId,
      priceCents: marketSale.priceCents,
      soldOn: marketSale.soldOn,
      pricedOn,
    })
    .from(printing)
    .innerJoin(marketSale, eq(marketSale.printingId, printing.id))
    .leftJoin(salesCheck, eq(salesCheck.cardNumber, printing.cardNumber))
    .where(
      and(
        inArray(printing.cardNumber, inList(cardNumbers)),
        isNull(printing.hiddenAt),
        gte(marketSale.soldOn, sql`date(${pricedOn}, ${`-${days} days`})`),
        lte(marketSale.soldOn, pricedOn),
      ),
    );
};
