import {
  type CollectionSort,
  type Holding,
  type HoldingWorth,
  PRICE_DAYS,
  type RealizedProfit,
  type Sale,
  type UnrealizedProfit,
  holdingOf,
  priceOn,
  realizedProfitOf,
  sortHoldings,
  toPlainDate,
  unrealizedProfitOf,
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
  unrealized: UnrealizedProfit;
  /** Of every sale, also of cards that are all sold. */
  realized: RealizedProfit;
  hasSales: boolean;
};

/** Everything a collector owns, with prices, for My collection and the API. */
export const getCollectionDetails = async (
  collection: Pick<
    Collection,
    "listOwnedPrintings" | "listMarketSalesOfOwned" | "listDisposals"
  >,
  sort: CollectionSort,
  now = new Date(),
): Promise<CollectionDetails> => {
  const today = toPlainDate(now);
  const [owned, sales, disposals] = await Promise.all([
    collection.listOwnedPrintings(),
    collection.listMarketSalesOfOwned(today, PRICE_DAYS),
    collection.listDisposals(),
  ]);
  const salesOf = new Map<string, (Sale & { pricedOn: string })[]>();
  for (const sale of sales) {
    const known = salesOf.get(sale.printingId);
    if (known) known.push(sale);
    else salesOf.set(sale.printingId, [sale]);
  }

  const holdings = owned.map(({ printing, purchases }): HoldingDetails => {
    const recent = salesOf.get(printing.id) ?? [];
    const price = priceOn(recent, recent[0]?.pricedOn ?? today);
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
    unrealized: unrealizedProfitOf(holdings),
    realized: realizedProfitOf(disposals),
    hasSales: disposals.length > 0,
  };
};
