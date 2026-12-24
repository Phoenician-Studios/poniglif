import {
  PRICE_DAYS,
  type PriceSummary,
  formatDate,
  formatUsd,
} from "@poniglif/core";

type Price = PriceSummary["price"];

/** A price as a tile or a list shows it. */
export const priceLabel = (price: Price): string =>
  price ? formatUsd(price.priceCents) : "No price yet";

const sales = (count: number) => (count === 1 ? "1 sale" : `${count} sales`);

const FEW_SALES = 2;

/** Why a price can't be depended on, in a few words. Empty if it can. */
export const lowDataLabel = (price: Price): string | undefined => {
  if (!price?.isLowData) return undefined;
  return price.saleCount <= FEW_SALES
    ? "Low data: few sales"
    : "Low data: sales far apart";
};

/** One line on where a price comes from. */
export const priceSource = (price: Price, updatedOn: string): string => {
  if (!price) return "We haven’t seen a sale of this printing.";

  const { saleCount, isCurrent, date } = price;
  if (!isCurrent) {
    return `Last known price, from ${formatDate(date)}. Nothing sold in the last ${PRICE_DAYS} days.`;
  }
  const source =
    saleCount === 1
      ? `From 1 sale in the last ${PRICE_DAYS} days`
      : `Average of ${sales(saleCount)}, last ${PRICE_DAYS} days`;
  return `${source}. Updated ${formatDate(updatedOn)}`;
};
