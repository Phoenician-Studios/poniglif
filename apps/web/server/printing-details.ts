import {
  type PriceSummary,
  SALES_NEEDED,
  summarizePrice,
  toPlainDate,
} from "@poniglif/core";
import {
  type CatalogPrinting,
  type Database,
  findPricedOn,
  findPrinting,
  listMarketSales,
  listPrintingsOfCard,
} from "@poniglif/db";

type ListedSale = { id: string; priceCents: number; soldOn: string };

export type PrintingDetails = {
  printing: CatalogPrinting;
  /** The day the prices are worked out for: the last one with new sales. */
  updatedOn: string;
  otherPrintings: (CatalogPrinting & {
    price: PriceSummary["price"];
  })[];
} & PriceSummary<ListedSale>;

/** One printing with its price and sales, for its page and the API. */
export const getPrintingDetails = async (
  db: Database,
  printingId: string,
  now = new Date(),
): Promise<PrintingDetails | undefined> => {
  const printing = await findPrinting(db, printingId);
  if (!printing) return undefined;

  const { cardNumber } = printing;
  const pricedOn = await findPricedOn(db, cardNumber, toPlainDate(now));
  const [printings, sales] = await Promise.all([
    listPrintingsOfCard(db, cardNumber),
    listMarketSales(db, { cardNumber, today: pricedOn, ...SALES_NEEDED }),
  ]);
  const summaryOf = (id: string) =>
    summarizePrice(
      sales
        .filter((sale) => sale.printingId === id)
        .map(({ id, priceCents, soldOn }) => ({ id, priceCents, soldOn })),
      pricedOn,
    );

  return {
    printing,
    updatedOn: pricedOn,
    ...summaryOf(printingId),
    otherPrintings: printings
      .filter(({ id }) => id !== printingId)
      .map((other) => ({ ...other, price: summaryOf(other.id).price })),
  };
};
