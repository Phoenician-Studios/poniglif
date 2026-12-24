type SoldCopies = {
  quantity: number;
  /** Per copy. Null means unknown. */
  costCents: number | null;
};

type Sale = {
  quantity: number;
  /** Per copy. */
  priceCents: number;
  /** For the whole sale. */
  feeCents: number;
  copies: readonly SoldCopies[];
};

export type SaleProfit = {
  /** What the copies with a known cost sold for, and their part of the fees. */
  saleCents: number;
  feeCents: number;
  costCents: number;
  /** Null when none of the copies has a known cost. */
  profitCents: number | null;
  copiesWithoutCost: number;
};

const sum = <T>(items: readonly T[], amountOf: (item: T) => number) =>
  items.reduce((total, item) => total + amountOf(item), 0);

/**
 * What one sale made. Copies without a cost are left out, and the fees are
 * split evenly per copy.
 */
export const saleProfitOf = ({
  quantity,
  priceCents,
  feeCents,
  copies,
}: Sale): SaleProfit => {
  const copiesWithoutCost = sum(copies, (sold) =>
    sold.costCents === null ? sold.quantity : 0,
  );
  const counted = quantity - copiesWithoutCost;
  const saleCents = counted * priceCents;
  const countedFeeCents = Math.round((feeCents * counted) / quantity);
  const costCents = sum(
    copies,
    (sold) => sold.quantity * (sold.costCents ?? 0),
  );

  return {
    saleCents,
    feeCents: countedFeeCents,
    costCents,
    profitCents: counted === 0 ? null : saleCents - countedFeeCents - costCents,
    copiesWithoutCost,
  };
};

export type RealizedProfit = {
  /** Null when every copy sold is left out. 0 when nothing was sold. */
  profitCents: number | null;
  copiesWithoutCost: number;
};

/** What a collector's sales made together. */
export const realizedProfitOf = (sales: readonly Sale[]): RealizedProfit => {
  const profits = sales.map(saleProfitOf);
  const known = profits.filter(({ profitCents }) => profitCents !== null);

  return {
    profitCents:
      profits.length > 0 && known.length === 0
        ? null
        : sum(known, ({ profitCents }) => profitCents ?? 0),
    copiesWithoutCost: sum(profits, (profit) => profit.copiesWithoutCost),
  };
};

type OwnedPrinting = {
  /** The Current Price of one copy, or null when there is none. */
  priceCents: number | null;
  purchases: readonly {
    remainingQuantity: number;
    /** Per copy. Null means unknown. */
    costCents: number | null;
  }[];
};

export type UnrealizedProfit = {
  /** Null when every copy owned is left out. 0 when nothing is owned. */
  profitCents: number | null;
  /** Copies that have a price but no cost. */
  copiesWithoutCost: number;
  /** Copies that have no price, whether or not their cost is known. */
  copiesWithoutPrice: number;
};

/** What a collector would make by selling everything at the Current Price. */
export const unrealizedProfitOf = (
  owned: readonly OwnedPrinting[],
): UnrealizedProfit => {
  let profitCents: number | null = null;
  let copiesWithoutCost = 0;
  let copiesWithoutPrice = 0;

  for (const { priceCents, purchases } of owned) {
    for (const { remainingQuantity, costCents } of purchases) {
      if (remainingQuantity === 0) continue;
      if (priceCents === null) copiesWithoutPrice += remainingQuantity;
      else if (costCents === null) copiesWithoutCost += remainingQuantity;
      else {
        profitCents =
          (profitCents ?? 0) + remainingQuantity * (priceCents - costCents);
      }
    }
  }

  const hasLeftOut = copiesWithoutCost + copiesWithoutPrice > 0;
  return {
    profitCents: profitCents ?? (hasLeftOut ? null : 0),
    copiesWithoutCost,
    copiesWithoutPrice,
  };
};
