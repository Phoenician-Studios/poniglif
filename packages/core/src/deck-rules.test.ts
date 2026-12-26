import { describe, expect, it } from "vitest";
import type { DeckCard, DeckList } from "./deck";
import {
  type CardDeckRule,
  type CardRestriction,
  type DeckRules,
  allowsAnyCopies,
  checkDeck,
  lowestBlockIn,
  verdictOf,
} from "./deck-rules";

const TODAY = "2026-12-26";
const SOURCE = "https://example.com/notice";
const official = { startsOn: "2026-04-01", endsOn: null, source: SOURCE };

const card = (number: string, changes: Partial<DeckCard> = {}): DeckCard => ({
  number,
  name: `Card ${number}`,
  type: "character",
  colors: ["Red"],
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "Slash",
  traits: ["Lantern Crew"],
  effect: null,
  blockNumber: 4,
  ...changes,
});

const leader = card("L-1", {
  name: "Mira",
  type: "leader",
  colors: ["Red", "Green"],
  cost: null,
});

/** 12 cards with 4 copies and one with 2, which makes 50. */
const legalDeck = (): DeckList => ({
  format: "standard",
  leader,
  cards: Array.from({ length: 13 }, (_, index) => ({
    card: card(`C-${index + 1}`),
    quantity: index === 12 ? 2 : 4,
  })),
});

/** The legal deck, with other cards and copies in its first places. */
const deckWith = (
  ...entries: [card: DeckCard, quantity?: number][]
): DeckList => {
  const deck = legalDeck();
  entries.forEach(([changed, quantity = 4], index) => {
    deck.cards[index] = { card: changed, quantity };
  });
  return deck;
};

const rules = (
  restrictions: CardRestriction[] = [],
  cardRules: CardDeckRule[] = [],
): DeckRules => ({
  checkedOn: TODAY,
  formats: [
    { ...official, format: "standard", lowestBlock: 2, endsOn: "2027-03-31" },
    { ...official, format: "standard", lowestBlock: 3, startsOn: "2027-04-01" },
    { ...official, format: "extra", lowestBlock: null },
  ],
  restrictions,
  cardRules,
});

const problemsOf = (deck: DeckList, using = rules(), on = TODAY) =>
  checkDeck(deck, using, on).problems;

describe("a deck's size and Leader", () => {
  it("accepts exactly 1 Leader and 50 other cards", () => {
    expect(checkDeck(legalDeck(), rules(), TODAY)).toEqual({
      problems: [],
      unchecked: [],
    });
  });

  it("asks for a Leader", () => {
    expect(problemsOf({ ...legalDeck(), leader: null })).toMatchObject([
      { kind: "no-leader", title: "Pick a Leader" },
    ]);
  });

  it.each([
    [1, "Add 1 more card", 49],
    [0, "Add 2 more cards", 48],
    [3, "Take out 1 card", 51],
    [4, "Take out 2 cards", 52],
  ])("with %i copies in the last place, says %j", (quantity, title, size) => {
    const deck = legalDeck();
    deck.cards[12]!.quantity = quantity;

    expect(problemsOf(deck)).toMatchObject([
      {
        kind: "deck-size",
        title,
        reason: `A deck needs exactly 50, and this one has ${size}.`,
      },
    ]);
  });

  it("says what a new deck needs", () => {
    const empty: DeckList = { format: "standard", leader: null, cards: [] };

    expect(problemsOf(empty).map(({ title }) => title)).toEqual([
      "Pick a Leader",
      "Add 50 more cards",
    ]);
  });
});

describe("colors", () => {
  it("reports a card that shares no color with the Leader", () => {
    const blue = card("B-1", { name: "Tobin", colors: ["Blue"] });

    expect(problemsOf(deckWith([blue]))).toEqual([
      {
        kind: "color",
        title: "Tobin",
        reason: "This card is blue. Your Leader is red and green.",
        cardNumbers: ["B-1"],
        keep: 0,
        source: null,
      },
    ]);
  });

  it("accepts a card with one of the Leader's colors", () => {
    const green = card("G-1", { colors: ["Green"] });

    expect(problemsOf(deckWith([green]))).toEqual([]);
  });
});

describe("copies of a card number", () => {
  const five = () => {
    const deck = deckWith([card("C-1"), 5]);
    deck.cards[12]!.quantity = 1;
    return deck;
  };

  it("reports more than 4", () => {
    expect(problemsOf(five())).toMatchObject([
      {
        kind: "copies",
        reason: "A deck can have 4 copies of a card number, and you have 5.",
        cardNumbers: ["C-1"],
        keep: 4,
      },
    ]);
  });

  it("allows any number of a card that says so", () => {
    const anyCopies = { ...official, cardNumber: "C-1", kind: "any-copies" };

    expect(problemsOf(five(), rules([], [anyCopies as CardDeckRule]))).toEqual(
      [],
    );
  });
});

describe("the official restrictions", () => {
  const banned: CardRestriction = {
    ...official,
    kind: "banned",
    cardNumber: "C-1",
  };

  it("reports a banned card, with the notice", () => {
    expect(problemsOf(legalDeck(), rules([banned]))).toEqual([
      {
        kind: "banned",
        title: "Card C-1",
        reason: "Banned on the official list since Apr 1, 2026.",
        cardNumbers: ["C-1"],
        keep: 0,
        source: SOURCE,
      },
    ]);
  });

  it("reports a banned Leader, which can't just be taken out", () => {
    const bannedLeader = { ...banned, cardNumber: "L-1" };

    expect(problemsOf(legalDeck(), rules([bannedLeader]))).toMatchObject([
      { kind: "banned", title: "Mira", keep: null },
    ]);
  });

  it("ignores a ban on a card that isn't in the deck", () => {
    const other = { ...banned, cardNumber: "C-99" };

    expect(problemsOf(legalDeck(), rules([other]))).toEqual([]);
  });

  it.each([
    ["the day before it starts", "2026-11-26", 0],
    ["the day it starts", "2026-11-27", 1],
    ["the day it ends", "2027-01-31", 1],
    ["the day after it ends", "2027-02-01", 0],
  ])("applies on the right days: %s", (_, on, count) => {
    const dated = { ...banned, startsOn: "2026-11-27", endsOn: "2027-01-31" };

    expect(problemsOf(legalDeck(), rules([dated]), on)).toHaveLength(count);
  });

  it("reports copies over a card's limit, once", () => {
    const limited: CardRestriction = {
      ...official,
      kind: "limited",
      cardNumber: "C-1",
      copies: 1,
    };
    const over = deckWith([card("C-1"), 5]);
    over.cards[12]!.quantity = 1;

    expect(problemsOf(over, rules([limited]))).toMatchObject([
      {
        kind: "limited",
        reason: "Limited to 1 copy on the official list, and you have 5.",
        keep: 1,
        source: SOURCE,
      },
    ]);
    const within = deckWith([card("C-1"), 1], [card("C-2"), 4]);
    within.cards.push({ card: card("C-14"), quantity: 3 });
    expect(problemsOf(within, rules([limited]))).toEqual([]);
  });

  const pair = (cardNumber: string, otherCardNumber: string) =>
    rules([{ ...official, kind: "banned-pair", cardNumber, otherCardNumber }]);

  it("reports a banned pair", () => {
    expect(problemsOf(legalDeck(), pair("C-1", "C-2"))).toMatchObject([
      {
        kind: "banned-pair",
        title: "Card C-1 with Card C-2",
        cardNumbers: ["C-1", "C-2"],
        source: SOURCE,
      },
    ]);
  });

  it("reports a banned pair of the Leader and a card", () => {
    expect(problemsOf(legalDeck(), pair("C-1", "L-1"))).toMatchObject([
      { kind: "banned-pair", title: "Card C-1 with Mira" },
    ]);
  });

  it("ignores a card with no copies left", () => {
    const deck = legalDeck();
    deck.cards.push({
      card: card("C-14", { colors: ["Blue"], blockNumber: null }),
      quantity: 0,
    });
    const { restrictions } = pair("C-1", "C-14");
    const using = rules([...restrictions, { ...banned, cardNumber: "C-14" }]);

    expect(checkDeck(deck, using, TODAY)).toEqual({
      problems: [],
      unchecked: [],
    });
  });

  it("accepts one card of a banned pair", () => {
    expect(problemsOf(legalDeck(), pair("C-1", "C-99"))).toEqual([]);
  });
});

describe("block numbers", () => {
  const old = card("C-1", { blockNumber: 1 });

  it("reports a card older than Standard allows", () => {
    expect(problemsOf(deckWith([old]))).toMatchObject([
      {
        kind: "block",
        reason: "Block 1 isn’t allowed. Standard allows block 2 and higher.",
        cardNumbers: ["C-1"],
        keep: 0,
      },
    ]);
  });

  it("reports an old Leader", () => {
    const deck = { ...legalDeck(), leader: { ...leader, blockNumber: 1 } };

    expect(problemsOf(deck)).toMatchObject([
      { kind: "block", title: "Mira", keep: null },
    ]);
  });

  it("allows every block in Extra", () => {
    const deck: DeckList = {
      ...deckWith([old], [card("C-2", { blockNumber: null })]),
      format: "extra",
    };

    expect(checkDeck(deck, rules(), TODAY)).toEqual({
      problems: [],
      unchecked: [],
    });
  });

  it("moves to the next blocks on the day they change", () => {
    const deck = deckWith([card("C-1", { blockNumber: 2 })]);

    expect(problemsOf(deck, rules(), "2027-03-31")).toEqual([]);
    expect(problemsOf(deck, rules(), "2027-04-01")).toHaveLength(1);
  });

  it("uses the official block of a card whose block was updated", () => {
    const updated: CardDeckRule = {
      ...official,
      kind: "block",
      cardNumber: "C-1",
      block: 4,
    };

    expect(problemsOf(deckWith([old]), rules([], [updated]))).toEqual([]);
  });

  it("allows a card that's legal in every format", () => {
    const always: CardDeckRule = {
      ...official,
      kind: "every-format",
      cardNumber: "C-1",
    };

    expect(problemsOf(deckWith([old]), rules([], [always]))).toEqual([]);
  });

  it("says a block number is unknown, instead of calling the card illegal", () => {
    const deck = deckWith([card("C-1", { blockNumber: null })]);

    expect(checkDeck(deck, rules(), TODAY)).toEqual({
      problems: [],
      unchecked: [
        {
          kind: "block",
          reason: "We don’t know the block number of every card.",
          cardNumbers: ["C-1"],
        },
      ],
    });
  });
});

describe("Leaders that change the deck rules", () => {
  const withRule = (
    rule:
      | { kind: "highest-cost"; cost: number; cardType: "event" | null }
      | { kind: "only-trait"; trait: string },
  ) => rules([], [{ ...official, ...rule, cardNumber: "L-1" }]);

  it("reports cards above the highest cost", () => {
    const deck = deckWith(
      [card("C-1", { cost: 5 })],
      [card("C-2", { cost: 4 })],
    );
    const using = withRule({ kind: "highest-cost", cost: 4, cardType: null });

    expect(problemsOf(deck, using)).toMatchObject([
      {
        kind: "leader-rule",
        reason: "Your Leader, Mira, doesn’t allow cards that cost 5 or more.",
        cardNumbers: ["C-1"],
        keep: 0,
      },
    ]);
  });

  it("applies a highest cost to one type of card", () => {
    const deck = deckWith(
      [card("C-1", { cost: 2, type: "event" })],
      [card("C-2", { cost: 2 })],
    );
    const using = withRule({
      kind: "highest-cost",
      cost: 1,
      cardType: "event",
    });

    expect(problemsOf(deck, using)).toMatchObject([
      {
        reason: "Your Leader, Mira, doesn’t allow Events that cost 2 or more.",
        cardNumbers: ["C-1"],
      },
    ]);
  });

  it("reports cards without the only trait allowed", () => {
    const deck = deckWith([card("C-1", { traits: ["Teapot Isles"] })]);
    const using = withRule({ kind: "only-trait", trait: "lantern crew" });

    expect(problemsOf(deck, using)).toMatchObject([
      {
        kind: "leader-rule",
        reason: "Your Leader, Mira, allows only lantern crew cards.",
        cardNumbers: ["C-1"],
      },
    ]);
  });

  it("ignores the rule when another Leader has it", () => {
    const using = rules(
      [],
      [{ ...official, kind: "only-trait", trait: "Navy", cardNumber: "L-2" }],
    );

    expect(problemsOf(legalDeck(), using)).toEqual([]);
  });

  it("lists details it needs and doesn't have as unchecked", () => {
    const deck = deckWith([
      card("C-1", { cost: null, traits: [], colors: [] }),
    ]);
    const using = rules(
      [],
      [
        {
          ...official,
          kind: "only-trait",
          trait: "Lantern Crew",
          cardNumber: "L-1",
        },
        {
          ...official,
          kind: "highest-cost",
          cost: 4,
          cardType: null,
          cardNumber: "L-1",
        },
      ],
    );
    const { problems, unchecked } = checkDeck(deck, using, TODAY);

    expect(problems).toEqual([]);
    expect(unchecked.map(({ kind }) => kind)).toEqual([
      "color",
      "trait",
      "cost",
    ]);
  });
});

it("lists every problem at once", () => {
  const deck = deckWith(
    [card("C-1"), 6],
    [card("C-2", { colors: ["Blue"], blockNumber: 1 })],
  );
  const using = rules([
    { ...official, kind: "banned", cardNumber: "C-1" },
    {
      ...official,
      kind: "banned-pair",
      cardNumber: "C-1",
      otherCardNumber: "C-2",
    },
  ]);

  expect(problemsOf(deck, using).map(({ kind }) => kind)).toEqual([
    "deck-size",
    "banned",
    "copies",
    "color",
    "block",
    "banned-pair",
  ]);
});

describe("what to call a deck", () => {
  const verdict = (deck: DeckList, using: DeckRules | undefined = rules()) =>
    verdictOf(checkDeck(deck, using, TODAY));

  it("is ready only when everything was checked and nothing is wrong", () => {
    expect(verdict(legalDeck())).toBe("ready");
    expect(verdict(deckWith([card("C-1", { blockNumber: null })]))).toBe(
      "unchecked",
    );
    expect(verdict(deckWith([card("C-1", { colors: ["Blue"] })]))).toBe(
      "not-legal",
    );
  });

  it("is a draft without a Leader or 50 cards, whatever else is wrong", () => {
    expect(verdict({ ...legalDeck(), leader: null })).toBe("draft");
    expect(verdict(deckWith([card("C-1", { colors: ["Blue"] }), 3]))).toBe(
      "draft",
    );
  });

  it("is never ready when the official rules aren't loaded", () => {
    const check = checkDeck(legalDeck(), undefined, TODAY);
    expect(check.problems).toEqual([]);
    expect(check.unchecked).toEqual([
      {
        kind: "official-rules",
        reason: "The official rules for this format aren’t loaded.",
        cardNumbers: [],
      },
    ]);
    expect(verdictOf(check)).toBe("unchecked");
    expect(verdict(legalDeck(), { ...rules(), formats: [] })).toBe("unchecked");
  });
});

describe("what a format and a card allow on a day", () => {
  it("knows the oldest block", () => {
    expect(lowestBlockIn("standard", rules(), TODAY)).toBe(2);
    expect(lowestBlockIn("standard", rules(), "2027-04-01")).toBe(3);
    expect(lowestBlockIn("extra", rules(), TODAY)).toBeNull();
    expect(lowestBlockIn("standard", rules(), "2026-03-31")).toBeUndefined();
  });

  it("knows the cards that can have any number of copies", () => {
    const using = rules(
      [],
      [{ ...official, kind: "any-copies", cardNumber: "C-1" }],
    );
    expect(allowsAnyCopies(card("C-1"), using, TODAY)).toBe(true);
    expect(allowsAnyCopies(card("C-1"), using, "2026-03-31")).toBe(false);
    expect(allowsAnyCopies(card("C-2"), using, TODAY)).toBe(false);
    expect(allowsAnyCopies(card("C-1"), undefined, TODAY)).toBe(false);
  });
});
