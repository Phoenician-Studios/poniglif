import {
  type SaleProfit,
  type RealizedProfit,
  type UnrealizedProfit,
  formatDate,
  formatSignedUsd,
  formatUsd,
} from "@poniglif/core";
import type { Disposal } from "@poniglif/db";
import { copiesText } from "../purchases/wording";

/* How a collector's sales are put into words, so every screen says the same. */

/** Such as "1 copy at $55.00". */
export const saleTitle = ({
  quantity,
  priceCents,
}: Pick<Disposal, "quantity" | "priceCents">) =>
  `${copiesText(quantity)} at ${formatUsd(priceCents)}`;

/** Such as "Dec 1, 2026. Fees $6.20". */
export const saleNote = ({
  soldOn,
  feeCents,
}: Pick<Disposal, "soldOn" | "feeCents">) =>
  `${formatDate(soldOn)}. ${feeCents === 0 ? "No fees" : `Fees ${formatUsd(feeCents)}`}`;

/** Such as "+$10.80 realized". */
export const realizedText = (profitCents: number | null) =>
  profitCents === null
    ? "No Cost yet"
    : `${formatSignedUsd(profitCents)} realized`;

const haveNoCost = (copies: number) =>
  copies === 1
    ? "1 copy has no Cost, so it’s left out."
    : `${copiesText(copies)} have no Cost, so they’re left out.`;

/** How a sale's profit was worked out. */
export const profitSteps = ({
  saleCents,
  feeCents,
  costCents,
  profitCents,
  copiesWithoutCost,
}: SaleProfit): string => {
  if (profitCents === null) return haveNoCost(copiesWithoutCost);
  const steps = `${formatUsd(saleCents)} sale − ${formatUsd(feeCents)} fees − ${formatUsd(costCents)} Cost`;
  return copiesWithoutCost > 0
    ? `${steps}. ${haveNoCost(copiesWithoutCost)}`
    : steps;
};

const areLeftOut = (copies: number, which: string, total: string) =>
  `${copiesText(copies)} ${which} ${copies === 1 ? "is" : "are"} left out of ${total}`;

const soldWithoutCost = (copies: number) =>
  `${areLeftOut(copies, "you sold with no Cost", "realized profit")}.`;

/** Which copies the profit totals leave out, or nothing if they have all. */
export const leftOutTexts = (
  unrealized: UnrealizedProfit,
  realized: RealizedProfit,
): string[] => {
  const { copiesWithoutCost: noCost, copiesWithoutPrice: noPrice } = unrealized;
  const all = noCost + noPrice;
  const texts: string[] = [];

  if (noCost > 0 && noPrice > 0) {
    texts.push(
      `${copiesText(all)} are left out of unrealized profit: ${noCost} with no Cost and ${noPrice} with no price.`,
    );
  } else if (all > 0) {
    const which = noCost > 0 ? "with no Cost" : "with no price";
    texts.push(`${areLeftOut(all, which, "unrealized profit")}.`);
  }
  if (realized.copiesWithoutCost > 0) {
    texts.push(soldWithoutCost(realized.copiesWithoutCost));
  }
  return texts;
};

/** What a collector who sold everything made. */
export const soldOutText = ({
  profitCents,
  copiesWithoutCost,
}: RealizedProfit): string => {
  if (profitCents === null) {
    return "Your realized profit isn’t known, because the copies you sold have no Cost.";
  }
  const total = `Your realized profit is ${formatSignedUsd(profitCents)}.`;
  return copiesWithoutCost > 0
    ? `${total} ${soldWithoutCost(copiesWithoutCost)}`
    : total;
};

/** What removing a sale does. */
export const removalText = (
  quantity: number,
  profitCents: number | null,
): string => {
  const back =
    quantity === 1
      ? "The copy goes back into your collection"
      : `The ${copiesText(quantity)} go back into your collection`;
  if (!profitCents) return `${back}.`;
  const amount = formatUsd(Math.abs(profitCents));
  return profitCents > 0
    ? `${back}, and ${amount} comes off your realized profit.`
    : `${back}, and its ${amount} loss no longer counts.`;
};
