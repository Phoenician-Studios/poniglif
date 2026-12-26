import { describe, expect, it } from "vitest";
import { deckContents, renamedDeck } from "./deck-rules";
import { errorsIn } from "./purchase-rules";

const deck = {
  name: "Red rush",
  leaderNumber: "TS01-001",
  cards: [{ number: "TS01-002", quantity: 4 }],
};

const errorsOf = (changes: object) => {
  const { error } = deckContents.safeParse({ ...deck, ...changes });
  return error && errorsIn(error);
};

describe("a deck that's being saved", () => {
  it("can be unfinished or break the game's rules", () => {
    expect(errorsOf({})).toBeUndefined();
    expect(errorsOf({ leaderNumber: null, cards: [] })).toBeUndefined();
    expect(
      errorsOf({ cards: [{ number: "TS01-002", quantity: 50 }] }),
    ).toBeUndefined();
  });

  it.each([
    ["no name", { name: "  " }, { name: "Give your deck a name." }],
    [
      "a long name",
      { name: "x".repeat(41) },
      { name: "Use 40 characters or fewer." },
    ],
    [
      "a format we don't know",
      { format: "old" },
      { format: "Choose standard or extra." },
    ],
    [
      "none of a card",
      { cards: [{ number: "TS01-002", quantity: 0 }] },
      { cards: "Each card needs a quantity from 1 to 50." },
    ],
    [
      "more than 50 cards",
      {
        cards: [
          { number: "TS01-002", quantity: 30 },
          { number: "TS01-003", quantity: 21 },
        ],
      },
      { cards: "A deck can’t have more than 50 cards." },
    ],
    [
      "a card number twice",
      { cards: [...deck.cards, ...deck.cards] },
      { cards: "List each card number once." },
    ],
  ])("can't have %s", (_, changes, errors) => {
    expect(errorsOf(changes)).toEqual(errors);
  });

  it("loses spaces around its name", () => {
    expect(renamedDeck.parse({ name: " Red " })).toEqual({ name: "Red" });
  });
});
