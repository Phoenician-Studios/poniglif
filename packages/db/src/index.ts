import { type AnyD1Database, drizzle } from "drizzle-orm/d1";
import * as schema from "./schema";

export * from "./card-details";
export * from "./catalog";
export * from "./catalog-load";
export * from "./collection";
export {
  type CatalogCard,
  type DeckCardSearchResult,
  DECK_CARDS_PER_PAGE,
  findCardTypes,
  findLeader,
  listCardsWithColors,
  searchDeckCards,
} from "./deck-cards";
// Not decksOf, because collectionOf is the only way to private data.
export type { DeckContents, SavedDeck } from "./decks";
export * from "./deck-rules";
export * from "./jobs";
export * from "./market-sales";
export * from "./provider-usage";
export * from "./sales-check";
export * from "./schema";

/** Wraps a Cloudflare D1 binding in typed queries. */
export const createDb = (binding: AnyD1Database) =>
  drizzle(binding, { schema });

export type Database = ReturnType<typeof createDb>;
