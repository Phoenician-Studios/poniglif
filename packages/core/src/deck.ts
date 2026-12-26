export type CardType = "leader" | "character" | "event" | "stage" | "don";

/** A card number with what decks need. Null means unknown or doesn't apply. */
export type DeckCard = {
  number: string;
  name: string;
  type: CardType;
  /** Such as "Red". */
  colors: string[];
  cost: number | null;
  power: number | null;
  counter: number | null;
  attribute: string | null;
  traits: string[];
  effect: string | null;
  blockNumber: number | null;
};

export type DeckEntry = { card: DeckCard; quantity: number };

export type DeckFormat = "standard" | "extra";

export type DeckList = {
  format: DeckFormat;
  leader: DeckCard | null;
  /**
   * One entry per card number, so alternate art is already counted together.
   * Never holds a Leader or a DON!! card.
   */
  cards: DeckEntry[];
};

/** Not counting the Leader. */
export const DECK_SIZE = 50;

/** Of one card number, unless the card itself says otherwise. */
export const MOST_COPIES_IN_DECK = 4;

/** Whether a card can go in a deck with this Leader. */
export const sharesColor = (
  leader: Pick<DeckCard, "colors">,
  card: Pick<DeckCard, "colors">,
): boolean => card.colors.some((color) => leader.colors.includes(color));
