import { formatDate, formatUsd } from "@poniglif/core";
import type { CardCondition, Purchase } from "@poniglif/db";

/* How purchases are put into words, so every screen says the same. */

export const CONDITION_NAMES: Record<CardCondition, string> = {
  near_mint: "Near Mint",
  lightly_played: "Lightly Played",
  moderately_played: "Moderately Played",
  heavily_played: "Heavily Played",
  damaged: "Damaged",
};

export const copiesText = (count: number) =>
  count === 1 ? "1 copy" : `${count.toLocaleString("en-US")} copies`;

/** Such as "2 copies at $38.00". */
export const purchaseTitle = ({
  quantity,
  costCents,
}: Pick<Purchase, "quantity" | "costCents">) => {
  const copies = copiesText(quantity);
  if (costCents === null) return `${copies}, Cost unknown`;
  return costCents === 0
    ? `${copies}, free`
    : `${copies} at ${formatUsd(costCents)}`;
};

/** Such as "Mar 3, 2026. 1 since sold. Damaged". */
export const purchaseNote = ({
  quantity,
  remainingQuantity,
  purchasedOn,
  condition,
}: Pick<
  Purchase,
  "quantity" | "remainingQuantity" | "purchasedOn" | "condition"
>) => {
  const sold = quantity - remainingQuantity;
  return [
    formatDate(purchasedOn),
    ...(sold > 0 ? [`${sold.toLocaleString("en-US")} since sold`] : []),
    ...(condition === "near_mint" ? [] : [CONDITION_NAMES[condition]]),
  ].join(". ");
};
