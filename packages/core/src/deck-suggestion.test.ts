import { describe, expect, it } from "vitest";
import { DECK_SIZE, type DeckCard } from "./deck";
import {
  type CardDeckRule,
  type CardRestriction,
  type DeckRules,
  checkDeck,
  verdictOf,
} from "./deck-rules";
import {
  type DeckSuggestion,
  type DeckWishes,
  PLAY_STYLES,
  type StockedCard,
  suggestDeck,
} from "./deck-suggestion";
import { countCards } from "./deck-summary";

const TODAY = "2026-12-26";
const SOURCE = "https://example.com/notice";
const official = { startsOn: "2026-04-01", endsOn: null, source: SOURCE };

const card = (
  number: string,
  {
    owned = 0,
    priceCents = 100,
    ...changes
  }: Partial<StockedCard<DeckCard>> & Partial<DeckCard> = {},
): StockedCard<DeckCard> => ({
  owned,
  priceCents,
  card: {
    number,
    name: `Card ${number}`,
    type: "character",
    colors: ["Red"],
    cost: 3,
    power: 4000,
    counter: 1000,
    attribute: "Slash",
    traits: ["Paper Harbor"],
    effect: null,
    blockNumber: 4,
    ...changes,
  },
});

const LEADER = card("L-1", {
  name: "Mira",
  type: "leader",
  cost: null,
  counter: null,
  traits: ["Lantern Crew"],
});

/** Three cards of each play cost from 1 to 9, which is plenty. */
const POOL = Array.from({ length: 27 }, (_, index) =>
  card(`C-${String(index + 1).padStart(2, "0")}`, {
    cost: (index % 9) + 1,
  }),
);

/** The pool, with other cards in its first places. */
const poolWith = (...cards: StockedCard<DeckCard>[]) => [
  ...cards,
  ...POOL.slice(cards.length),
];

const rules = (
  restrictions: CardRestriction[] = [],
  cardRules: CardDeckRule[] = [],
): DeckRules => ({
  checkedOn: TODAY,
  formats: [
    { ...official, format: "standard", lowestBlock: 2 },
    { ...official, format: "extra", lowestBlock: null },
  ],
  restrictions,
  cardRules,
});

const wishes = (changes: Partial<DeckWishes> = {}): DeckWishes => ({
  style: "balanced",
  onlyOwned: false,
  budgetCents: null,
  variation: 0,
  ...changes,
});

type Changes = Partial<Omit<Parameters<typeof suggestDeck>[0], "wishes">> &
  Partial<DeckWishes>;

const suggest = ({
  leader = LEADER,
  cards = POOL,
  format = "standard",
  on = TODAY,
  ...changes
}: Changes = {}) =>
  suggestDeck({
    leader,
    cards,
    format,
    on,
    rules: "rules" in changes ? changes.rules : rules(),
    wishes: wishes(changes),
  });

const cardsOf = (suggestion: DeckSuggestion<DeckCard>) => {
  if (suggestion.outcome !== "deck") {
    throw new Error(`No deck: ${JSON.stringify(suggestion.lacks)}`);
  }
  return suggestion.cards;
};

const lacksOf = (suggestion: DeckSuggestion<DeckCard>) =>
  suggestion.outcome === "none" ? suggestion.lacks : [];

const copiesOf = (suggestion: DeckSuggestion<DeckCard>, number: string) =>
  cardsOf(suggestion).find((entry) => entry.card.number === number)?.quantity ??
  0;

const reasonOf = (suggestion: DeckSuggestion<DeckCard>, number: string) =>
  cardsOf(suggestion).find((entry) => entry.card.number === number)?.reason;

const averageCost = (suggestion: DeckSuggestion<DeckCard>) =>
  cardsOf(suggestion).reduce(
    (sum, entry) => sum + entry.quantity * entry.card.cost!,
    0,
  ) / DECK_SIZE;

/** What a deck costs without the Leader. */
const priceOf = (
  suggestion: DeckSuggestion<DeckCard>,
  pool: StockedCard<DeckCard>[],
) =>
  cardsOf(suggestion).reduce((sum, { card: { number }, quantity }) => {
    const { owned, priceCents } = pool.find(
      (entry) => entry.card.number === number,
    )!;
    const missing = Math.max(0, quantity - owned);
    return sum + (missing > 0 ? missing * priceCents! : 0);
  }, 0);

describe("a suggested deck", () => {
  it("has 50 cards and passes the rule check", () => {
    const cards = cardsOf(suggest());
    expect(countCards(cards)).toBe(DECK_SIZE);
    const deck = { format: "standard", leader: LEADER.card, cards } as const;
    expect(verdictOf(checkDeck(deck, rules(), TODAY))).toBe("ready");
  });

  it("is the same for the same choices, whatever order the cards come in", () => {
    for (const variation of [0, 3]) {
      expect(suggest({ variation, cards: [...POOL].reverse() })).toEqual(
        suggest({ variation }),
      );
    }
  });

  it("is another one when asked", () => {
    expect(suggest({ variation: 1 })).not.toEqual(suggest());
    expect(suggest({ variation: 2 })).not.toEqual(suggest({ variation: 1 }));
  });

  it("plays cheaper cards when fast and bigger ones in a late game", () => {
    const [fast, balanced, late] = PLAY_STYLES.map((style) =>
      averageCost(suggest({ style })),
    );
    expect(fast).toBeLessThan(balanced!);
    expect(balanced).toBeLessThan(late!);
  });

  it("prefers a trait of the Leader, then counters", () => {
    const suggestion = suggest({
      cards: [
        ...POOL,
        card("Z-1", { cost: 3, traits: ["Lantern Crew"] }),
        card("Z-2", { cost: 3, counter: 2000 }),
      ],
    });
    expect(copiesOf(suggestion, "Z-1")).toBe(4);
    expect(copiesOf(suggestion, "Z-2")).toBe(4);
    expect(reasonOf(suggestion, "Z-1")).toEqual({
      kind: "trait",
      trait: "Lantern Crew",
    });
    expect(reasonOf(suggestion, "Z-2")).toEqual({
      kind: "counter",
      counter: 2000,
    });
  });

  it("takes owned cards before better ones of the same cost", () => {
    const suggestion = suggest({
      cards: [
        ...POOL,
        card("Z-1", { counter: null, owned: 4 }),
        card("Z-2", { counter: null, owned: 1 }),
        ...["Z-3", "Z-4", "Z-5"].map((number) =>
          card(number, { counter: 2000, traits: ["Lantern Crew"] }),
        ),
      ],
    });
    expect(copiesOf(suggestion, "Z-1")).toBe(4);
    expect(copiesOf(suggestion, "Z-2")).toBeGreaterThan(0);
    expect(reasonOf(suggestion, "Z-1")).toEqual({
      kind: "owned",
      isEveryCopy: true,
    });
  });
});

describe("the reason for a card", () => {
  it.each([
    ["first-turn", "fast", { cost: 1 }],
    ["early", "fast", { cost: 2 }],
    ["cheap-event", "fast", { cost: 1, type: "event", counter: null }],
    ["cost", "balanced", { cost: 4 }],
    ["finisher", "late", { cost: 9, traits: ["Lantern Crew"] }],
  ] as const)("can be %s", (kind, style, changes) => {
    // No other card of this cost, so that it's certain to be picked.
    const others = POOL.filter((entry) => entry.card.cost !== changes.cost);
    const suggestion = suggest({
      style,
      cards: [...others, card("Z-1", changes as Partial<DeckCard>)],
    });
    expect(reasonOf(suggestion, "Z-1")?.kind).toBe(kind);
  });

  it("is that nothing better was left, when that's true", () => {
    const sameCost = POOL.map(({ card: { number } }) =>
      card(number, { cost: 9 }),
    );
    const reasons = cardsOf(suggest({ style: "fast", cards: sameCost })).map(
      ({ reason }) => reason.kind,
    );
    expect(reasons[0]).toBe("cost");
    expect(reasons.at(-1)).toBe("filler");
  });
});

describe("the rules", () => {
  it("leaves out cards that can't be played", () => {
    const suggestion = suggest({
      rules: rules([{ ...official, kind: "banned", cardNumber: "Z-1" }]),
      cards: [
        ...POOL,
        card("Z-1", { owned: 4 }),
        card("Z-2", { owned: 4, colors: ["Blue"] }),
        card("Z-3", { owned: 4, blockNumber: 1 }),
        card("Z-4", { owned: 4, blockNumber: null }),
        card("Z-5", { owned: 4, colors: [] }),
        card("Z-6", { owned: 4, type: "leader" }),
        card("Z-7", { owned: 4, type: "don" }),
      ],
    });
    expect(
      cardsOf(suggestion).filter((entry) => entry.card.number > "Z"),
    ).toEqual([]);
  });

  it("allows cards without a block number in a format for every block", () => {
    const cards = POOL.map((entry) => ({
      ...entry,
      card: { ...entry.card, blockNumber: null },
    }));
    const leader = {
      ...LEADER,
      card: { ...LEADER.card, blockNumber: null },
    };
    expect(suggest({ cards, leader, format: "extra" }).outcome).toBe("deck");
    expect(lacksOf(suggest({ cards }))).toEqual([
      { kind: "cards", missing: 50, usable: 0, unpriced: 0, unchecked: 27 },
    ]);
  });

  it("keeps to the copies of a limited card", () => {
    const suggestion = suggest({
      rules: rules([
        { ...official, kind: "limited", cardNumber: "Z-1", copies: 1 },
      ]),
      cards: [...POOL, card("Z-1", { owned: 4 })],
    });
    expect(copiesOf(suggestion, "Z-1")).toBe(1);
  });

  it("uses only one card of a banned pair, and keeps the one that's needed", () => {
    // 48 copies without the pair, so only the unlimited one makes a deck.
    const cards = [
      ...POOL.slice(0, 12),
      card("Z-1", { traits: ["Lantern Crew"], counter: 2000 }),
      card("Z-2"),
    ];
    const suggestion = suggest({
      cards,
      rules: rules([
        {
          ...official,
          kind: "banned-pair",
          cardNumber: "Z-1",
          otherCardNumber: "Z-2",
        },
        { ...official, kind: "limited", cardNumber: "Z-1", copies: 1 },
      ]),
    });
    expect(copiesOf(suggestion, "Z-1")).toBe(0);
    expect(copiesOf(suggestion, "Z-2")).toBeGreaterThanOrEqual(2);
  });

  it("goes over 4 copies only if the card allows it and nothing else helps", () => {
    const anyCopies = rules(
      [],
      [{ ...official, kind: "any-copies", cardNumber: "Z-1" }],
    );
    const lots = card("Z-1", { owned: 50, cost: 1 });
    expect(
      copiesOf(suggest({ rules: anyCopies, cards: [...POOL, lots] }), "Z-1"),
    ).toBe(4);
    expect(
      copiesOf(
        suggest({ rules: anyCopies, cards: [...POOL.slice(0, 5), lots] }),
        "Z-1",
      ),
    ).toBe(30);
  });

  it("keeps to what the Leader says", () => {
    const suggestion = suggest({
      rules: rules(
        [],
        [
          {
            ...official,
            kind: "highest-cost",
            cardNumber: "L-1",
            cost: 5,
            cardType: null,
          },
        ],
      ),
      style: "late",
    });
    expect(
      Math.max(...cardsOf(suggestion).map((entry) => entry.card.cost!)),
    ).toBe(5);
  });
});

describe("no legal deck", () => {
  it("says so without the official rules", () => {
    const lacks = [{ kind: "rules" }];
    expect(lacksOf(suggest({ rules: undefined }))).toEqual(lacks);
    expect(lacksOf(suggest({ rules: { ...rules(), formats: [] } }))).toEqual(
      lacks,
    );
  });

  it("says what's wrong with the Leader", () => {
    expect(
      lacksOf(
        suggest({
          rules: rules([{ ...official, kind: "banned", cardNumber: "L-1" }]),
        }),
      ),
    ).toEqual([
      {
        kind: "leader-not-legal",
        reasons: ["Banned on the official list since Apr 1, 2026."],
      },
    ]);
  });

  it("counts what's missing from a collection", () => {
    const cards = poolWith(
      card("Z-1", { owned: 6 }),
      card("Z-2", { owned: 3, priceCents: null }),
    );
    expect(lacksOf(suggest({ cards, onlyOwned: true }))).toEqual([
      { kind: "leader-not-owned" },
      { kind: "cards", missing: 43, usable: 7, unpriced: 0, unchecked: 0 },
    ]);
  });

  it("needs only the Leader when the cards are there", () => {
    const cards = POOL.map((entry) => ({ ...entry, owned: 4 }));
    for (const budgetCents of [null, 0]) {
      expect(lacksOf(suggest({ cards, onlyOwned: true, budgetCents }))).toEqual(
        [{ kind: "leader-not-owned" }],
      );
    }
    const leader = { ...LEADER, owned: 1 };
    // The budget doesn't matter then.
    expect(
      suggest({ cards, leader, onlyOwned: true, budgetCents: 0 }).outcome,
    ).toBe("deck");
  });

  it("says what the cheapest deck costs, with the Leader", () => {
    expect(lacksOf(suggest({ budgetCents: 4000 }))).toEqual([
      { kind: "budget", shortCents: 1100, cheapestCents: 5100 },
    ]);
    expect(suggest({ budgetCents: 5100 }).outcome).toBe("deck");
  });

  it("doesn't buy cards without a price on a budget", () => {
    const cards = POOL.map((entry, index) => ({
      ...entry,
      priceCents: index < 5 ? 100 : null,
    }));
    expect(lacksOf(suggest({ cards, budgetCents: 100_000 }))).toEqual([
      { kind: "cards", missing: 30, usable: 20, unpriced: 22, unchecked: 0 },
    ]);
    expect(suggest({ cards }).outcome).toBe("deck");
  });

  it("doesn't buy a Leader without a price on a budget", () => {
    const cards = POOL.map((entry) => ({ ...entry, owned: 4 }));
    const leader = { ...LEADER, priceCents: null };
    for (const budgetCents of [0, 100_000]) {
      expect(lacksOf(suggest({ cards, leader, budgetCents }))).toEqual([
        { kind: "leader-unpriced" },
      ]);
    }
    expect(suggest({ cards, leader }).outcome).toBe("deck");
    expect(
      suggest({ cards, leader: { ...leader, owned: 1 }, budgetCents: 0 })
        .outcome,
    ).toBe("deck");
  });
});

/** Always the same numbers, so that a failure can be repeated. */
const randomFrom = (seed: number) => () => {
  seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};

it("keeps its promises for any collection, budget and rules", () => {
  for (let seed = 1; seed <= 150; seed += 1) {
    const random = randomFrom(seed * 7919);
    const upTo = (most: number) => Math.floor(random() * (most + 1));
    const pool = Array.from({ length: 13 + upTo(12) }, (_, index) =>
      card(`R-${index}`, {
        cost: upTo(10),
        counter: [null, 1000, 2000][upTo(2)]!,
        traits: random() < 0.4 ? ["Lantern Crew"] : [],
        owned: random() < 0.4 ? upTo(5) : 0,
        priceCents: random() < 0.1 ? null : upTo(900),
      }),
    );
    const using = rules([
      { ...official, kind: "limited", cardNumber: "R-0", copies: 1 },
      ...[2, 4].map((index) => ({
        ...official,
        kind: "banned-pair" as const,
        cardNumber: "R-1",
        otherCardNumber: `R-${index}`,
      })),
    ]);
    const request = {
      cards: pool,
      rules: using,
      style: PLAY_STYLES[upTo(2)]!,
      variation: upTo(2),
    };
    const isLegal = (suggestion: DeckSuggestion<DeckCard>) =>
      verdictOf(
        checkDeck(
          {
            format: "standard",
            leader: LEADER.card,
            cards: cardsOf(suggestion),
          },
          using,
          TODAY,
        ),
      ) === "ready";

    const [lack] = lacksOf(suggest({ ...request, budgetCents: 0 }));
    if (lack?.kind !== "budget") continue;
    // The cheapest deck it names exists, and a cent less isn't enough.
    const exact = suggest({ ...request, budgetCents: lack.cheapestCents });
    expect(isLegal(exact), `seed ${seed}`).toBe(true);
    expect(priceOf(exact, pool) + LEADER.priceCents!).toBe(lack.cheapestCents);
    expect(
      suggest({ ...request, budgetCents: lack.cheapestCents - 1 }).outcome,
    ).toBe("none");

    const budgetCents = lack.cheapestCents + upTo(8000);
    const roomy = suggest({ ...request, budgetCents });
    expect(isLegal(roomy)).toBe(true);
    expect(priceOf(roomy, pool) + LEADER.priceCents!).toBeLessThanOrEqual(
      budgetCents,
    );
  }
});
