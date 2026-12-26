/** What a collector has of a card, and what another copy costs. */
export type CardStock = {
  /** Copies owned now, of every printing together. */
  owned: number;
  /** Of the cheapest printing with a Current Price. Null if none has one. */
  priceCents: number | null;
};

type Numbered = { number: string };

type DeckOf<Card> = {
  leader: Card | null;
  cards: { card: Card; quantity: number }[];
};

type CardNeed<Card> = {
  card: Card;
  /** Copies in the deck. */
  needed: number;
  /** Undefined until it's looked up. */
  stock: CardStock | undefined;
};

export type MissingCard<Card> = CardStock & {
  card: Card;
  needed: number;
  missing: number;
  /** Of all the missing copies. Null without a price. */
  costCents: number | null;
};

export type DeckNeeds<Card> = {
  /** Copies in the deck, with its Leader. */
  needed: number;
  /** How many of those the collector has. */
  owned: number;
  missing: number;
  /** Of the missing copies with a price. Null if none has one. */
  costCents: number | null;
  /** Missing copies that aren't in costCents. */
  unpriced: number;
  /** The highest cost first, and the ones without a price last. */
  cards: MissingCard<Card>[];
  /** False if a card wasn't looked up. The numbers leave that one out. */
  isComplete: boolean;
};

/** A deck's cards beside what the collector has. The Leader is one card. */
export const needsOf = <Card extends Numbered>(
  { leader, cards }: DeckOf<Card>,
  stockOf: (cardNumber: string) => CardStock | undefined,
): CardNeed<Card>[] =>
  [...(leader ? [{ card: leader, quantity: 1 }] : []), ...cards].map(
    ({ card, quantity }) => ({
      card,
      needed: quantity,
      stock: stockOf(card.number),
    }),
  );

const add = (numbers: number[]) => numbers.reduce((sum, n) => sum + n, 0);

export const summarizeNeeds = <Card extends Numbered>(
  needs: CardNeed<Card>[],
): DeckNeeds<Card> => {
  const known = needs.flatMap(({ card, needed, stock }) => {
    if (!stock) return [];
    const missing = Math.max(0, needed - stock.owned);
    const costCents =
      stock.priceCents === null ? null : stock.priceCents * missing;
    return { ...stock, card, needed, missing, costCents };
  });
  const cards = known
    .filter(({ missing }) => missing > 0)
    .sort((a, b) => (b.costCents ?? -1) - (a.costCents ?? -1));
  const priced = cards.flatMap(({ costCents }) => costCents ?? []);
  const needed = add(known.map((entry) => entry.needed));
  const missing = add(cards.map((entry) => entry.missing));

  return {
    needed,
    owned: needed - missing,
    missing,
    costCents: priced.length > 0 ? add(priced) : null,
    unpriced: add(
      cards.map((entry) => (entry.costCents === null ? entry.missing : 0)),
    ),
    cards,
    isComplete: known.length === needs.length,
  };
};
