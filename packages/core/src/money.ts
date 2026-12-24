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

/** Shows a gain or a loss with its sign, such as "+$22.14" or "−$3.00". */
export const formatSignedUsd = (cents: number): string => {
  if (cents === 0) return formatUsd(0);
  return `${cents > 0 ? "+" : "−"}${formatUsd(Math.abs(cents))}`;
};

const AMOUNT = /^\$?\s*(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d{1,2}))?$/;

/** Reads an amount someone typed, such as "12.50" or "$1,200", as cents. */
export const parseUsd = (text: string): number | undefined => {
  const [, dollars, cents] = AMOUNT.exec(text.trim()) ?? [];
  if (dollars === undefined && cents === undefined) return undefined;

  const total =
    Number((dollars ?? "0").replaceAll(",", "")) * 100 +
    Number((cents ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(total) ? total : undefined;
};
