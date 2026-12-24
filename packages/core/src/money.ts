const usdFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

/** Formats an amount held as whole cents, the way every amount is stored. */
export const formatUsd = (cents: number): string => {
  if (!Number.isSafeInteger(cents)) {
    throw new RangeError(`Expected whole cents, got ${cents}`);
  }

  return usdFormatter.format(cents / 100);
};
