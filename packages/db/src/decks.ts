import { type DeckFormat, type DeckList, copyNameOf } from "@poniglif/core";
import { type SQL, and, asc, desc, eq, sql } from "drizzle-orm";
import { type CatalogCard, catalogCardColumns } from "./deck-cards";
import type { Database } from "./index";
import { card, deck, deckCard } from "./schema";

/** A deck with everything its page and the rule check need. */
export type SavedDeck = DeckList & {
  id: string;
  name: string;
  leader: CatalogCard | null;
  cards: { card: CatalogCard; quantity: number }[];
  createdAt: Date;
  updatedAt: Date;
};

/** What a collector chooses in a deck. */
export type DeckContents = {
  name: string;
  /** Left as it is when missing. New decks start with standard. */
  format?: DeckFormat;
  leaderNumber: string | null;
  cards: { number: string; quantity: number }[];
};

/**
 * One collector's decks. Only collectionOf uses it, so that there's a single
 * way to private data.
 */
export const decksOf = (db: Database, collectorId: string) => {
  const myDeck = (id: string) =>
    and(eq(deck.id, id), eq(deck.userId, collectorId));

  /** All reads are in one batch, so a change can't come between them. */
  const readDecks = async (which?: SQL): Promise<SavedDeck[]> => {
    const mine = and(eq(deck.userId, collectorId), which);
    const [decks, leaders, cards] = await db.batch([
      db
        .select()
        .from(deck)
        .where(mine)
        .orderBy(desc(deck.createdAt), desc(sql`${deck}.rowid`)),
      db
        .select({ deckId: deck.id, ...catalogCardColumns })
        .from(deck)
        .innerJoin(card, eq(card.number, deck.leaderNumber))
        .where(mine),
      db
        .select({
          deckId: deckCard.deckId,
          quantity: deckCard.quantity,
          ...catalogCardColumns,
        })
        .from(deckCard)
        .innerJoin(deck, eq(deck.id, deckCard.deckId))
        .innerJoin(card, eq(card.number, deckCard.cardNumber))
        .where(mine)
        .orderBy(sql`${card.cost} is null`, asc(card.cost), asc(card.number)),
    ]);

    const found = new Map<string, SavedDeck>(
      decks.map(({ id, name, format, createdAt, updatedAt }) => [
        id,
        { id, name, format, leader: null, cards: [], createdAt, updatedAt },
      ]),
    );
    for (const { deckId, ...leader } of leaders) {
      found.get(deckId)!.leader = leader;
    }
    for (const { deckId, quantity, ...rest } of cards) {
      found.get(deckId)!.cards.push({ card: rest, quantity });
    }
    return [...found.values()];
  };

  const findDeck = async (id: string): Promise<SavedDeck | undefined> =>
    (await readDecks(eq(deck.id, id)))[0];

  /** One piece of JSON, because D1 takes at most 100 values per statement. */
  const putCards = (deckId: string, cards: DeckContents["cards"]) =>
    db.insert(deckCard).select(
      sql`select ${deckId}, value ->> 'number', value ->> 'quantity'
          from json_each(${JSON.stringify(cards)})
          where exists (
            select 1 from deck
            where deck.id = ${deckId} and deck.user_id = ${collectorId}
          )`,
    );

  return {
    /** Every deck, newest first. */
    list: () => readDecks(),

    find: findDeck,

    create: async ({
      name,
      format,
      leaderNumber,
      cards,
    }: DeckContents): Promise<SavedDeck> => {
      const id = crypto.randomUUID();
      await db.batch([
        db
          .insert(deck)
          .values({ id, userId: collectorId, name, format, leaderNumber }),
        putCards(id, cards),
      ]);
      return (await findDeck(id))!;
    },

    /** Replaces everything in the deck, or nothing if it isn't there. */
    save: async (
      id: string,
      { name, format, leaderNumber, cards }: DeckContents,
    ): Promise<SavedDeck | undefined> => {
      await db.batch([
        db.update(deck).set({ name, format, leaderNumber }).where(myDeck(id)),
        db.delete(deckCard).where(
          sql`${deckCard.deckId} in (
            select id from deck where id = ${id} and user_id = ${collectorId}
          )`,
        ),
        putCards(id, cards),
      ]);
      return findDeck(id);
    },

    rename: async (id: string, name: string): Promise<boolean> => {
      const renamed = await db
        .update(deck)
        .set({ name })
        .where(myDeck(id))
        .returning({ id: deck.id });
      return renamed.length > 0;
    },

    copy: async (id: string): Promise<SavedDeck | undefined> => {
      const original = await findDeck(id);
      if (!original) return undefined;

      const copyId = crypto.randomUUID();
      await db.batch([
        db.insert(deck).values({
          id: copyId,
          userId: collectorId,
          name: copyNameOf(original.name),
          format: original.format,
          leaderNumber: original.leader?.number,
        }),
        putCards(
          copyId,
          original.cards.map(({ card: { number }, quantity }) => ({
            number,
            quantity,
          })),
        ),
      ]);
      return findDeck(copyId);
    },

    delete: async (id: string): Promise<boolean> => {
      const deleted = await db
        .delete(deck)
        .where(myDeck(id))
        .returning({ id: deck.id });
      return deleted.length > 0;
    },
  };
};
