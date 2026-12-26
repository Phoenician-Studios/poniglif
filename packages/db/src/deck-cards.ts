import { type CardType, type DeckCard, MAIN_DECK_TYPES } from "@poniglif/core";
import { type SQL, and, asc, eq, inArray, sql } from "drizzle-orm";
import { LONGEST_SEARCH, hasWord, wordsOf } from "./catalog";
import { inList } from "./in-list";
import type { Database } from "./index";
import { card } from "./schema";

export const DECK_CARDS_PER_PAGE = 24;

/** A card as the deck builder shows it, whatever printing is played. */
export type CatalogCard = DeckCard & { imageUrl: string | null };

/** The regular version's picture, or another one's if that has none. */
const picture = sql<string | null>`(
  select version.image_ref
  from printing version
  where version.card_number = ${sql.raw('"card"."number"')}
  order by version.image_ref is null, version.hidden_at is not null,
    version.language <> 'en', version.variant <> 'Regular',
    version.variant, version.id
  limit 1
)`;

export const catalogCardColumns = {
  number: card.number,
  // D1 loses one of two columns with the same name in a batch.
  name: sql<string>`${card.name}`.as("card_name"),
  // Every query leaves out the cards whose type isn't known.
  type: sql<CardType>`${card.type}`.as("card_type"),
  colors: card.colors,
  cost: card.cost,
  power: card.power,
  counter: card.counter,
  attribute: card.attribute,
  traits: card.traits,
  effect: card.effect,
  blockNumber: card.blockNumber,
  imageUrl: picture.as("image_url"),
};

/** The provider still has a version of it. Saved decks keep the others. */
const isListed = sql`${card.number} in (select card_number from printing where hidden_at is null)`;

const hasColor = (colors: string[]) =>
  sql`exists (select 1 from json_each(${card.colors}) where value in ${inList(colors)})`;

export type DeckCardSearch = {
  /** A card number, or any part of a name. Empty lists every card. */
  query?: string;
  types?: readonly CardType[];
  /** Cards with at least one of these. Without it, every color. */
  colors?: string[];
  /** Counts from 1. */
  page?: number;
};

export type DeckCardSearchResult = {
  cards: CatalogCard[];
  /** On all pages together. */
  total: number;
};

/**
 * Finds cards for a deck, one per card number, cheapest to play first. Cards
 * whose details aren't loaded yet can't be found here, nor those that the
 * provider stopped listing.
 *
 * `which` narrows it further. It isn't exported from the package, because it
 * can reach private tables. collectionOf uses it.
 */
export const findDeckCards = async (
  db: Database,
  {
    query = "",
    types = MAIN_DECK_TYPES,
    colors,
    page = 1,
  }: DeckCardSearch = {},
  which?: SQL,
): Promise<DeckCardSearchResult> => {
  if (query.trim().length > LONGEST_SEARCH) return { cards: [], total: 0 };

  const matches = and(
    isListed,
    which,
    inArray(card.type, inList([...types])),
    colors && hasColor(colors),
    ...wordsOf(query).map(hasWord),
  );
  const [cards, counts] = await db.batch([
    db
      .select(catalogCardColumns)
      .from(card)
      .where(matches)
      .orderBy(sql`${card.cost} is null`, asc(card.cost), asc(card.number))
      .limit(DECK_CARDS_PER_PAGE)
      .offset((page - 1) * DECK_CARDS_PER_PAGE),
    db
      .select({ total: sql<number>`count(*)` })
      .from(card)
      .where(matches),
  ]);
  return { cards, total: counts[0]?.total ?? 0 };
};

/** Searches every card. */
export const searchDeckCards = (db: Database, search?: DeckCardSearch) =>
  findDeckCards(db, search);

/** A Leader by its card number, unless the provider stopped listing it. */
export const findLeader = async (
  db: Database,
  number: string,
): Promise<CatalogCard | undefined> => {
  const [leader] = await db
    .select(catalogCardColumns)
    .from(card)
    .where(and(eq(card.number, number), eq(card.type, "leader"), isListed));
  return leader;
};

/** Every card with one of these colors that can go in a deck, on no pages. */
export const listCardsWithColors = (
  db: Database,
  colors: string[],
): Promise<CatalogCard[]> =>
  db
    .select(catalogCardColumns)
    .from(card)
    .where(
      and(isListed, inArray(card.type, [...MAIN_DECK_TYPES]), hasColor(colors)),
    )
    .orderBy(asc(card.number));

/** The types of these card numbers. Numbers that don't exist are left out. */
export const findCardTypes = async (
  db: Database,
  numbers: string[],
): Promise<Map<string, string>> => {
  const found = await db
    .select({ number: card.number, type: card.type })
    .from(card)
    .where(inArray(card.number, inList(numbers)));
  return new Map(found.map(({ number, type }) => [number, type]));
};
