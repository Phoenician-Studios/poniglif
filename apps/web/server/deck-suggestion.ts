import {
  type DeckFormat,
  type DeckLack,
  type DeckNeeds,
  type DeckWishes,
  type SuggestedCard,
  needsOf,
  suggestDeck,
  summarizeNeeds,
} from "@poniglif/core";
import {
  type CatalogCard,
  type Collection,
  type Database,
  listCardsWithColors,
  searchDeckCards,
} from "@poniglif/db";
import { cardNumbersIn, getCardStock, stockOfCards } from "./card-stock";
import type { OfficialRules } from "./deck-check";

export type SuggestedDeck = {
  outcome: "deck";
  cards: SuggestedCard<CatalogCard>[];
  /** What the collector has of it, and what the rest costs. */
  needs: DeckNeeds<CatalogCard>;
  /** Copies owned, by card number. */
  owned: Record<string, number>;
  /** The deck before this one had the same cards. */
  isRepeat: boolean;
};

export type Suggestion = SuggestedDeck | { outcome: "none"; lacks: DeckLack[] };

type Wanted = {
  leader: CatalogCard;
  format: DeckFormat;
  wishes: DeckWishes;
};

const contentsOf = (cards: SuggestedCard<CatalogCard>[]) =>
  cards.map(({ card, quantity }) => `${quantity}x${card.number}`).join();

/** Suggests a deck from the whole catalog. Nothing is saved. */
export const getSuggestion = async (
  db: Database,
  collection: Pick<Collection, "countCopiesOf">,
  { leader, format, wishes }: Wanted,
  { rules, today }: OfficialRules,
): Promise<Suggestion> => {
  const cards = await listCardsWithColors(db, leader.colors);
  const numbers = [leader, ...cards].map(({ number }) => number);
  // Only a budget needs the price of every card, which is a lot of sales.
  const found =
    wishes.budgetCents === null
      ? stockOfCards(numbers, await collection.countCopiesOf(numbers), [])
      : await getCardStock(db, collection, numbers);
  const stock = new Map(found.map((entry) => [entry.number, entry]));
  const withStock = (card: CatalogCard) => ({
    ...stock.get(card.number)!,
    card,
  });

  const suggest = (variation: number) =>
    suggestDeck({
      leader: withStock(leader),
      format,
      cards: cards.map(withStock),
      wishes: { ...wishes, variation },
      rules,
      on: today,
    });
  const suggestion = suggest(wishes.variation);
  if (suggestion.outcome === "none") return suggestion;

  const before =
    wishes.variation > 0 ? suggest(wishes.variation - 1) : undefined;
  const deck = { leader, cards: suggestion.cards };
  const deckStock = new Map(
    (await getCardStock(db, collection, cardNumbersIn(deck))).map((entry) => [
      entry.number,
      entry,
    ]),
  );
  return {
    ...suggestion,
    needs: summarizeNeeds(needsOf(deck, (number) => deckStock.get(number))),
    owned: Object.fromEntries(
      [...deckStock].map(([number, { owned }]) => [number, owned]),
    ),
    isRepeat:
      before?.outcome === "deck" &&
      contentsOf(before.cards) === contentsOf(suggestion.cards),
  };
};

const LEADERS_SHOWN = 3;

/** A few Leaders to start with. The ones that the collector owns go first. */
export const getFirstLeaders = async (
  db: Database,
  collection: Pick<Collection, "searchDeckCards">,
  picked?: CatalogCard,
): Promise<CatalogCard[]> => {
  const search = { types: ["leader"] } as const;
  const [mine, all] = await Promise.all([
    collection.searchDeckCards(search),
    searchDeckCards(db, search),
  ]);
  const leaders = new Map(
    [...mine.cards, ...all.cards].map((leader) => [leader.number, leader]),
  );
  const first = [...leaders.values()].slice(0, LEADERS_SHOWN);
  return !picked || first.some(({ number }) => number === picked.number)
    ? first
    : [picked, ...first.slice(0, LEADERS_SHOWN - 1)];
};
