import {
  type CardStock,
  PRICE_DAYS,
  priceOn,
  toPlainDate,
} from "@poniglif/core";
import {
  type Collection,
  type Database,
  type RecentSale,
  type SavedDeck,
  listRecentSalesOfCards,
} from "@poniglif/db";

/** A deck has at most 51, and the builder asks for a page of cards at a time. */
export const MOST_CARDS_ASKED = 100;

export type NumberedStock = CardStock & { number: string };

/** Puts the copies and the sales together, for each card number asked for. */
export const stockOfCards = (
  cardNumbers: string[],
  copies: Map<string, number>,
  sales: (RecentSale & { cardNumber: string })[],
): NumberedStock[] => {
  const salesOf = new Map<string, typeof sales>();
  for (const sale of sales) {
    const known = salesOf.get(sale.printingId);
    if (known) known.push(sale);
    else salesOf.set(sale.printingId, [sale]);
  }

  const cheapest = new Map<string, number>();
  for (const ofPrinting of salesOf.values()) {
    const { cardNumber, pricedOn } = ofPrinting[0]!;
    const price = priceOn(ofPrinting, pricedOn);
    if (!price) continue;
    cheapest.set(
      cardNumber,
      Math.min(price.priceCents, cheapest.get(cardNumber) ?? Infinity),
    );
  }

  return cardNumbers.map((number) => ({
    number,
    owned: copies.get(number) ?? 0,
    priceCents: cheapest.get(number) ?? null,
  }));
};

/**
 * What a collector has of some cards, and what another copy of each costs.
 * Copies in other decks count too: every deck is compared with the whole
 * collection.
 */
export const getCardStock = async (
  db: Database,
  collection: Pick<Collection, "countCopiesOf">,
  cardNumbers: string[],
  now = new Date(),
): Promise<NumberedStock[]> => {
  if (cardNumbers.length === 0) return [];
  const [copies, sales] = await Promise.all([
    collection.countCopiesOf(cardNumbers),
    listRecentSalesOfCards(db, {
      cardNumbers,
      today: toPlainDate(now),
      days: PRICE_DAYS,
    }),
  ]);
  return stockOfCards(cardNumbers, copies, sales);
};

export const cardNumbersIn = ({
  leader,
  cards,
}: Pick<SavedDeck, "leader" | "cards">): string[] => [
  ...(leader ? [leader.number] : []),
  ...cards.map(({ card }) => card.number),
];
