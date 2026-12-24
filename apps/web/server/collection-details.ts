import {
  type CollectionSort,
  type Holding,
  type HoldingWorth,
  PRICE_DAYS,
  type Sale,
  addDays,
  holdingOf,
  priceOn,
  sortHoldings,
  toPlainDate,
  worthOf,
} from "@poniglif/core";
import type { Collection, OwnedPrinting } from "@poniglif/db";

export const HOLDINGS_PER_PAGE = 60;

export type HoldingDetails = OwnedPrinting &
  Holding &
  HoldingWorth & {
    /** The Current Price of one copy. Null if nothing sold lately. */
    priceCents: number | null;
    isLowData: boolean;
    /** When copies were last added. */
    addedAt: Date;
  };

export type CollectionDetails = {
  /** All of them, in order. */
  holdings: HoldingDetails[];
  copies: number;
  /** Of the copies with a Current Price. Null if none has one. */
  valueCents: number | null;
};

/** Everything a collector owns, with prices, for My collection and the API. */
export const getCollectionDetails = async (
  collection: Pick<Collection, "listOwnedPrintings" | "listMarketSalesOfOwned">,
  sort: CollectionSort,
  now = new Date(),
): Promise<CollectionDetails> => {
  const today = toPlainDate(now);
  const [owned, sales] = await Promise.all([
    collection.listOwnedPrintings(),
    collection.listMarketSalesOfOwned(addDays(today, -PRICE_DAYS), today),
  ]);
  const salesOf = new Map<string, Sale[]>();
  for (const sale of sales) {
    const known = salesOf.get(sale.printingId);
    if (known) known.push(sale);
    else salesOf.set(sale.printingId, [sale]);
  }

  const holdings = owned.map(({ printing, purchases }): HoldingDetails => {
    const price = priceOn(salesOf.get(printing.id) ?? [], today);
    const priceCents = price?.priceCents ?? null;
    const holding = holdingOf(purchases);
    return {
      printing,
      purchases,
      ...holding,
      priceCents,
      isLowData: price?.isLowData ?? false,
      ...worthOf(holding, priceCents),
      addedAt: new Date(
        Math.max(...purchases.map(({ createdAt }) => createdAt.getTime())),
      ),
    };
  });
  const values = holdings.flatMap(({ valueCents }) => valueCents ?? []);

  return {
    holdings: sortHoldings(holdings, sort),
    copies: holdings.reduce((sum, { copies }) => sum + copies, 0),
    valueCents: values.length
      ? values.reduce((sum, cents) => sum + cents, 0)
      : null,
  };
};
