import { and, desc, eq, inArray, lte, sql } from "drizzle-orm";
import type { Database } from "./index";
import { marketSale, printing } from "./schema";

export type PrintingSale = {
  id: string;
  printingId: string;
  priceCents: number;
  /** A plain date, such as "2026-12-24". */
  soldOn: string;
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
