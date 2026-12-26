import { type CardStock, type DeckNeeds, formatUsd } from "@poniglif/core";

/** How much of what a deck needs is there, such as "Own 1, missing 3". */
export const ownedText = (owned: number, needed: number) => {
  if (owned < needed) return `Own ${owned}, missing ${needed - owned}`;
  return needed === 1 ? "You own it" : `Own all ${needed}`;
};

/** For a card that may not be in the deck, such as "Own 1, $3.20". */
export const stockText = ({ owned, priceCents }: CardStock) => {
  const price = priceCents === null ? undefined : formatUsd(priceCents);
  return owned > 0
    ? `Own ${owned}, ${price ?? "no price yet"}`
    : (price ?? "No price yet");
};

type Needs = Pick<
  DeckNeeds<unknown>,
  "needed" | "owned" | "missing" | "costCents" | "unpriced"
>;

/** What a collector still has to buy, around the cost, which is in bold. */
export const needsText = (
  { needed, owned, missing, costCents, unpriced }: Needs,
  hasLeader: boolean,
): { before: string; cost?: string; after?: string } => {
  const leader = hasLeader && needed > 1 ? ", Leader included" : "";
  if (missing === 0) {
    return {
      before:
        needed === 1
          ? "You own the only card in this deck."
          : `You own all ${needed} cards${leader}.`,
    };
  }

  const start =
    needed === 1
      ? "You don’t own the only card in this deck yet."
      : `You own ${owned} of these ${needed} cards${leader}. You’re missing ${missing}.`;
  if (costCents === null) {
    return {
      before: `${start} ${missing === 1 ? "It has" : "They have"} no price yet.`,
    };
  }
  return {
    before: `${start} That’s about`,
    cost: formatUsd(costCents),
    after: unpriced > 0 ? `, not counting ${unpriced} with no price yet.` : ".",
  };
};
