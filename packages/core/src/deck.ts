export type CardType = "leader" | "character" | "event" | "stage" | "don";

/** What deck rules need to know about a card. Null means it has none. */
export type DeckCard = {
  number: string;
  name: string;
  type: CardType;
  /** Such as "Red". Some cards have two. */
  colors: string[];
  cost: number | null;
  power: number | null;
  counter: number | null;
  attribute: string | null;
  traits: string[];
  effect: string | null;
  /** Null when it isn't known yet. */
  blockNumber: number | null;
};

/** One card number and its copies, whichever printings they are. */
export type DeckEntry = { card: DeckCard; quantity: number };

export type DeckFormat = "standard" | "extra";

export type DeckList = {
  format: DeckFormat;
  leader: DeckCard | null;
  /** Without the Leader and DON!! cards. */
  cards: DeckEntry[];
};

/** Without the Leader. */
export const DECK_SIZE = 50;

/** Of one card number, unless a card says otherwise. */
export const MOST_COPIES_IN_DECK = 4;

/** A card fits a Leader when they have a color in common. */
export const sharesColor = (
  leader: Pick<DeckCard, "colors">,
  card: Pick<DeckCard, "colors">,
): boolean => card.colors.some((color) => leader.colors.includes(color));
