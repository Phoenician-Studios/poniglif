import {
  DECK_SIZE,
  LONGEST_DECK_NAME,
  MAIN_DECK_TYPES,
  countCards,
} from "@poniglif/core";
import { type Database, type DeckContents, findCardTypes } from "@poniglif/db";
import { z } from "zod";

/*
 * What a saved deck has to be, shared by the builder and the API. It can break
 * the game's rules, such as having too many copies, because decks are saved
 * before they're finished.
 */

const NAME_NEEDED = "Give your deck a name.";
const QUANTITY_NEEDED = `Each card needs a quantity from 1 to ${DECK_SIZE}.`;

export const deckName = z
  .string(NAME_NEEDED)
  .trim()
  .min(1, NAME_NEEDED)
  .max(LONGEST_DECK_NAME, `Use ${LONGEST_DECK_NAME} characters or fewer.`);

export const renamedDeck = z.object({ name: deckName });

const cardNumber = z.string("Give a card number.").min(1).max(40);

export const deckContents = z.object({
  name: deckName,
  format: z.enum(["standard", "extra"], "Choose standard or extra.").optional(),
  leaderNumber: cardNumber.nullable(),
  cards: z
    .array(
      z.object({
        number: cardNumber,
        quantity: z
          .int(QUANTITY_NEEDED)
          .min(1, QUANTITY_NEEDED)
          .max(DECK_SIZE, QUANTITY_NEEDED),
      }),
      "Send a list of cards.",
    )
    .refine((cards) => countCards(cards) <= DECK_SIZE, {
      error: `A deck can’t have more than ${DECK_SIZE} cards.`,
    })
    .refine(
      (cards) =>
        new Set(cards.map(({ number }) => number)).size === cards.length,
      { error: "List each card number once." },
    ),
}) satisfies z.ZodType<DeckContents>;

export type DeckErrors = Record<string, string>;

/** Checks that the cards exist and can be where the deck has them. */
export const findCardErrors = async (
  db: Database,
  { leaderNumber, cards }: DeckContents,
): Promise<DeckErrors | undefined> => {
  const numbers = cards.map(({ number }) => number);
  const types = await findCardTypes(
    db,
    leaderNumber ? [leaderNumber, ...numbers] : numbers,
  );

  const errors: DeckErrors = {};
  if (leaderNumber && types.get(leaderNumber) !== "leader") {
    errors.leaderNumber = `${leaderNumber} isn’t a Leader.`;
  }
  const wrong = numbers.find(
    (number) => !MAIN_DECK_TYPES.some((type) => type === types.get(number)),
  );
  if (wrong) errors.cards = `${wrong} can’t go in a deck.`;

  return Object.keys(errors).length > 0 ? errors : undefined;
};
