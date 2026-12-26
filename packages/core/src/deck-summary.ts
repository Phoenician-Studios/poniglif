import type { DeckCard, DeckEntry } from "./deck";

/** In the order the game's rules list them. */
export const CARD_COLORS = [
  "Red",
  "Green",
  "Blue",
  "Purple",
  "Black",
  "Yellow",
] as const;

export type CardColor = (typeof CARD_COLORS)[number];

type Entry = Pick<DeckEntry, "quantity"> & {
  card: Pick<DeckCard, "type" | "colors" | "cost">;
};

export const countCards = (entries: Pick<DeckEntry, "quantity">[]): number =>
  entries.reduce((sum, { quantity }) => sum + quantity, 0);

export type CostCount = { cost: number; count: number };

/**
 * How many cards there are of each play cost. It always has 1 to 10, and goes
 * further when a card does. Cards without a cost are left out.
 */
export const costCurve = (entries: Entry[]): CostCount[] => {
  const costs = entries.flatMap(({ card }) => card.cost ?? []);
  const lowest = Math.min(1, ...costs);
  const highest = Math.max(10, ...costs);

  return Array.from({ length: highest - lowest + 1 }, (_, index) => {
    const cost = lowest + index;
    return {
      cost,
      count: countCards(entries.filter(({ card }) => card.cost === cost)),
    };
  });
};

export type ColorCount = { color: CardColor; count: number };

/** A card with two colors counts for both. Colors without cards are left out. */
export const countByColor = (entries: Entry[]): ColorCount[] =>
  CARD_COLORS.map((color) => ({
    color,
    count: countCards(
      entries.filter(({ card }) => card.colors.includes(color)),
    ),
  })).filter(({ count }) => count > 0);

/** The types that go in the deck itself, beside its Leader. */
export const MAIN_DECK_TYPES = ["character", "event", "stage"] as const;

export type MainDeckType = (typeof MAIN_DECK_TYPES)[number];

export type TypeCount = { type: MainDeckType; count: number };

/** Types without cards are left out. */
export const countByType = (entries: Entry[]): TypeCount[] =>
  MAIN_DECK_TYPES.map((type) => ({
    type,
    count: countCards(entries.filter(({ card }) => card.type === type)),
  })).filter(({ count }) => count > 0);

export const LONGEST_DECK_NAME = 40;

const COPY_ENDING = " copy";

/** The name of a copy, cut so that it still fits. */
export const copyNameOf = (name: string): string =>
  name
    .slice(0, LONGEST_DECK_NAME - COPY_ENDING.length)
    // Half of an emoji can be left at the end.
    .replace(/[\uD800-\uDBFF]$/, "")
    .trimEnd() + COPY_ENDING;
