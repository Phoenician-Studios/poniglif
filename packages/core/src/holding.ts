type OwnedCopies = {
  remainingQuantity: number;
  /** Per copy. Null means unknown. */
  costCents: number | null;
};

export type Holding = {
  /** Copies owned now, without the ones already sold. */
  copies: number;
  /** Paid for those copies together. Null if any of them has no Cost. */
  costCents: number | null;
};

/** Adds up a collector's purchases of one printing. */
export const holdingOf = (purchases: readonly OwnedCopies[]): Holding => {
  const owned = purchases.filter(
    ({ remainingQuantity }) => remainingQuantity > 0,
  );

  return {
    copies: owned.reduce((sum, { remainingQuantity }) => {
      return sum + remainingQuantity;
    }, 0),
    costCents: owned.reduce<number | null>(
      (sum, { remainingQuantity, costCents }) =>
        sum === null || costCents === null
          ? null
          : sum + remainingQuantity * costCents,
      0,
    ),
  };
};
