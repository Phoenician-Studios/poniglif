import {
  DECK_SIZE,
  type DeckCard,
  type DeckFormat,
  MOST_COPIES_IN_DECK,
} from "./deck";
import {
  type DeckRules,
  allowsAnyCopies,
  checkDeck,
  verdictOf,
} from "./deck-rules";
import { MAIN_DECK_TYPES } from "./deck-summary";
import type { CardStock } from "./missing-cards";

/*
 * Suggests a deck for a Leader, with points and no AI. It fills the deck one
 * copy at a time, each time with the copy that has the most points. The two
 * tables below are the method: change a number there to change the decks.
 */

export const PLAY_STYLES = ["fast", "balanced", "late"] as const;

export type PlayStyle = (typeof PLAY_STYLES)[number];

/** What the next copy of a card gets points for. */
const POINTS = {
  /** The style still wants cards of this play cost. */
  wantedCost: 5,
  /** Owned copies win from the ones to buy, among cards of a wanted cost. */
  owned: 8,
  /** The card has a trait of the Leader. */
  sharedTrait: 3,
  per1000Counter: 1,
  /** The deck has this card already. Decks work better with more copies. */
  anotherCopy: 2,
  /** More than 4 of a card that allows it, so that every other one goes first. */
  overFourCopies: -20,
  /** It costs more than an even share of what's left of the budget. */
  overShare: -4,
  /** The most that chance adds when someone asks for another deck. */
  chance: 3,
};

/** How many cards each style wants, up to and including each play cost. */
const WANTED_COSTS: Record<PlayStyle, { upTo: number; cards: number }[]> = {
  fast: [
    { upTo: 1, cards: 12 },
    { upTo: 2, cards: 14 },
    { upTo: 3, cards: 11 },
    { upTo: 4, cards: 8 },
    { upTo: 5, cards: 3 },
    { upTo: Infinity, cards: 2 },
  ],
  balanced: [
    { upTo: 1, cards: 8 },
    { upTo: 2, cards: 10 },
    { upTo: 3, cards: 10 },
    { upTo: 4, cards: 9 },
    { upTo: 5, cards: 6 },
    { upTo: 7, cards: 5 },
    { upTo: Infinity, cards: 2 },
  ],
  late: [
    { upTo: 1, cards: 6 },
    { upTo: 2, cards: 8 },
    { upTo: 3, cards: 7 },
    { upTo: 4, cards: 9 },
    { upTo: 5, cards: 8 },
    { upTo: 7, cards: 7 },
    { upTo: Infinity, cards: 5 },
  ],
};

const BIG_COST = 7;
const BIG_COUNTER = 2000;

export type DeckWishes = {
  style: PlayStyle;
  /** Uses nothing that has to be bought, and no budget. */
  onlyOwned: boolean;
  /** For the cards to buy, the Leader included. Null for no limit. */
  budgetCents: number | null;
  /** 0 for the best deck, and higher for others. Each one is always the same. */
  variation: number;
};

/** The main reason a card is in a suggested deck. */
export type PickReason =
  | { kind: "owned"; isEveryCopy: boolean }
  | { kind: "finisher" }
  | { kind: "trait"; trait: string }
  | { kind: "counter"; counter: number }
  | { kind: "cheap-event" }
  | { kind: "first-turn" }
  | { kind: "early" }
  | { kind: "cost"; cost: number }
  /** Nothing better was left. */
  | { kind: "filler" };

export type SuggestedCard<Card> = {
  card: Card;
  quantity: number;
  reason: PickReason;
};

/** What stands in the way of a legal deck. */
export type DeckLack =
  /** Without the official rules, nobody can say that a deck is legal. */
  | { kind: "rules" }
  | { kind: "leader-not-legal"; reasons: string[] }
  | { kind: "leader-not-owned" }
  /** It has to be bought, and a budget can't count it. */
  | { kind: "leader-unpriced" }
  | {
      kind: "cards";
      missing: number;
      /** Copies that can go in the deck. */
      usable: number;
      /** Card numbers left out because a budget can't count them. */
      unpriced: number;
      /** Card numbers left out because a detail for the rules is missing. */
      unchecked: number;
    }
  | { kind: "budget"; shortCents: number; cheapestCents: number };

export type DeckSuggestion<Card> =
  | { outcome: "deck"; cards: SuggestedCard<Card>[] }
  | { outcome: "none"; lacks: DeckLack[] };

export type StockedCard<Card> = CardStock & { card: Card };

type SuggestionRequest<Card> = {
  leader: StockedCard<Card>;
  format: DeckFormat;
  /** Every card to choose from. The ones that can't be played are left out. */
  cards: StockedCard<Card>[];
  wishes: DeckWishes;
  rules: DeckRules | undefined;
  /** The day to play on, such as "2026-12-24". */
  on: string;
};

/** A card that can be played, with how many copies the deck can take. */
type Option<Card> = StockedCard<Card> & { copies: number };

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);

const byNumber = (
  { card: a }: { card: DeckCard },
  { card: b }: { card: DeckCard },
) => (a.number < b.number ? -1 : 1);

const sharedTrait = (card: DeckCard, leader: DeckCard) =>
  card.traits.find((trait) => leader.traits.includes(trait));

/** The place of a card in its style's list of wanted costs. */
const costGroupOf = ({ cost }: DeckCard, style: PlayStyle) =>
  cost === null
    ? undefined
    : WANTED_COSTS[style].findIndex(({ upTo }) => cost <= upTo);

/** A number from 0 to 1 that's always the same for the same text (FNV-1a). */
const chanceOf = (text: string) => {
  let hash = 2166136261;
  for (const letter of text) {
    hash = Math.imul(hash ^ letter.codePointAt(0)!, 16777619);
  }
  // Mixes the last letters in, which alone would change little.
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
};

/** The points of a card that stay the same while the deck fills up. */
const basePoints = (
  card: DeckCard,
  leader: DeckCard,
  { variation }: DeckWishes,
) =>
  (sharedTrait(card, leader) ? POINTS.sharedTrait : 0) +
  ((card.counter ?? 0) / 1000) * POINTS.per1000Counter +
  (variation > 0 ? chanceOf(`${card.number} ${variation}`) * POINTS.chance : 0);

/** What the next copy adds to the bill. Without a budget nobody counts. */
const costOfCopy = (
  { owned, priceCents }: CardStock,
  copiesBefore: number,
  { budgetCents }: DeckWishes,
) =>
  budgetCents === null || copiesBefore < owned ? 0 : (priceCents ?? Infinity);

const costsOf = <Card>(options: Option<Card>[], wishes: DeckWishes) =>
  options
    .flatMap((option) =>
      Array.from({ length: option.copies }, (_, before) =>
        costOfCopy(option, before, wishes),
      ),
    )
    .sort((a, b) => a - b);

/**
 * Every way to leave out one card of each banned pair, starting with the ways
 * that lose the fewest points. Few pairs have the same colors, so there are
 * only a handful of ways.
 */
const withoutPairs = <Card extends DeckCard>(
  options: Option<Card>[],
  pairs: [string, string][],
  pointsOf: (card: Card) => number,
): Option<Card>[][] => {
  const optionOf = (number: string) =>
    options.find(({ card }) => card.number === number);
  for (const [one, other] of pairs) {
    const some = optionOf(one);
    const rest = optionOf(other);
    if (!some || !rest) continue;
    const isWeaker = pointsOf(some.card) < pointsOf(rest.card);
    return (isWeaker ? [some, rest] : [rest, some]).flatMap((left) =>
      withoutPairs(
        options.filter((option) => option !== left),
        pairs,
        pointsOf,
      ),
    );
  }
  return [options];
};

type Pick<Card> = { option: Option<Card>; quantity: number; isFiller: boolean };

/**
 * Fills the deck from options that can all be in it together. They must have
 * at least 50 copies, and the cheapest 50 must fit the budget. Then this always
 * finds a deck: it never takes a copy that leaves too little for the rest.
 */
const fillDeck = <Card extends DeckCard>(
  options: Option<Card>[],
  leader: Card,
  budget: number,
  wishes: DeckWishes,
): Pick<Card>[] => {
  const wanted = WANTED_COSTS[wishes.style].map(({ cards }) => cards);
  const choices = options.map((option) => ({
    option,
    group: costGroupOf(option.card, wishes.style),
    points: basePoints(option.card, leader, wishes),
    quantity: 0,
    isFiller: false,
  }));
  /** Of every copy that isn't in the deck yet, cheapest first. */
  const costs = costsOf(options, wishes);
  let left = budget;

  for (let slots = DECK_SIZE; slots > 0; slots -= 1) {
    const mostForOne = Math.max(
      costs[slots - 1]!,
      left - sum(costs.slice(0, slots - 1)),
    );
    const evenShare = left / slots;

    let best: { choice: (typeof choices)[number]; cost: number } | undefined;
    let bestPoints = -Infinity;
    for (const choice of choices) {
      const { option, group, quantity } = choice;
      if (quantity >= option.copies) continue;
      const cost = costOfCopy(option, quantity, wishes);
      if (cost > mostForOne) continue;

      const points =
        choice.points +
        (group !== undefined && wanted[group]! > 0 ? POINTS.wantedCost : 0) +
        (quantity < option.owned ? POINTS.owned : 0) +
        (quantity > 0 ? POINTS.anotherCopy : 0) +
        (quantity >= MOST_COPIES_IN_DECK ? POINTS.overFourCopies : 0) +
        (cost > evenShare ? POINTS.overShare : 0);
      if (points > bestPoints) {
        bestPoints = points;
        best = { choice, cost };
      }
    }

    const { choice, cost } = best!;
    const { group } = choice;
    if (choice.quantity === 0) {
      choice.isFiller = group === undefined || wanted[group]! <= 0;
    }
    if (group !== undefined) wanted[group]! -= 1;
    choice.quantity += 1;
    left -= cost;
    costs.splice(costs.indexOf(cost), 1);
  }

  return choices.filter(({ quantity }) => quantity > 0);
};

const reasonFor = <Card extends DeckCard>(
  { option: { card, owned }, quantity, isFiller }: Pick<Card>,
  leader: Card,
  style: PlayStyle,
): PickReason => {
  if (owned > 0) return { kind: "owned", isEveryCopy: owned >= quantity };
  if (style === "late" && card.cost !== null && card.cost >= BIG_COST) {
    return { kind: "finisher" };
  }
  const trait = sharedTrait(card, leader);
  if (trait) return { kind: "trait", trait };
  if (card.counter !== null && card.counter >= BIG_COUNTER) {
    return { kind: "counter", counter: card.counter };
  }
  if (isFiller || card.cost === null) return { kind: "filler" };
  if (card.type === "event" && card.cost <= 2) return { kind: "cheap-event" };
  if (card.cost <= 1) return { kind: "first-turn" };
  if (card.type === "character" && card.cost === 2) return { kind: "early" };
  return { kind: "cost", cost: card.cost };
};

/**
 * Finds a legal deck of 50 cards that keeps to the wishes, or says what's in
 * the way. The same request always gives the same answer. It finds a deck
 * whenever there is one, and never gives one that fails checkDeck.
 */
export const suggestDeck = <Card extends DeckCard>({
  leader,
  format,
  cards,
  wishes: asked,
  rules,
  on,
}: SuggestionRequest<Card>): DeckSuggestion<Card> => {
  const wishes = asked.onlyOwned ? { ...asked, budgetCents: null } : asked;
  if (!rules) return { outcome: "none", lacks: [{ kind: "rules" }] };

  /** Everything that's wrong with some copies of a card, besides the size. */
  const checkCopies = (card?: Card) => {
    const { problems, unchecked } = checkDeck(
      {
        format,
        leader: leader.card,
        cards: card ? [{ card, quantity: MOST_COPIES_IN_DECK }] : [],
      },
      rules,
      on,
    );
    return {
      problems: problems.filter(({ kind }) => kind !== "deck-size"),
      unchecked,
    };
  };

  const ofLeader = checkCopies();
  if (ofLeader.unchecked.some(({ kind }) => kind === "official-rules")) {
    return { outcome: "none", lacks: [{ kind: "rules" }] };
  }
  const reasons = [...ofLeader.problems, ...ofLeader.unchecked].map(
    ({ reason }) => reason,
  );
  if (reasons.length > 0) {
    return { outcome: "none", lacks: [{ kind: "leader-not-legal", reasons }] };
  }

  const playable: (Option<Card> & { isUnlimited: boolean })[] = [];
  let unchecked = 0;
  for (const stocked of [...cards].sort(byNumber)) {
    const { card } = stocked;
    if (!MAIN_DECK_TYPES.some((type) => type === card.type)) continue;
    const found = checkCopies(card);
    const copies = Math.min(
      MOST_COPIES_IN_DECK,
      ...found.problems.map(({ keep }) => keep ?? 0),
    );
    if (copies === 0) continue;
    if (found.unchecked.length > 0) unchecked += 1;
    else {
      playable.push({
        ...stocked,
        copies,
        isUnlimited:
          found.problems.length === 0 && allowsAnyCopies(card, rules, on),
      });
    }
  }

  // Nothing is bought from owned cards, so a budget doesn't matter then.
  const budgetCents = wishes.onlyOwned ? null : wishes.budgetCents;
  const canBuy = ({ priceCents }: CardStock) =>
    !wishes.onlyOwned && (budgetCents === null || priceCents !== null);
  const pairs = rules.restrictions.flatMap((rule): [string, string][] =>
    rule.kind === "banned-pair" &&
    rule.startsOn <= on &&
    (rule.endsOn === null || on <= rule.endsOn)
      ? [[rule.cardNumber, rule.otherCardNumber]]
      : [],
  );
  // More than 4 copies of a card is legal for some, but only a last resort.
  const ways = [false, true].flatMap((isLastResort) =>
    withoutPairs(
      playable
        .map(({ isUnlimited, ...option }) => {
          const most = isLastResort && isUnlimited ? DECK_SIZE : option.copies;
          return {
            ...option,
            copies: canBuy(option) ? most : Math.min(most, option.owned),
          };
        })
        .filter(({ copies }) => copies > 0),
      pairs,
      (card) => basePoints(card, leader.card, wishes),
    ),
  );

  const lacks: DeckLack[] = [];
  if (leader.owned === 0 && !canBuy(leader)) {
    lacks.push({
      kind: wishes.onlyOwned ? "leader-not-owned" : "leader-unpriced",
    });
  }
  const leaderCents =
    budgetCents === null || leader.owned > 0 ? 0 : (leader.priceCents ?? 0);
  const budget = (budgetCents ?? 0) - leaderCents;
  let usable = 0;
  let cheapest = Infinity;

  for (const options of ways) {
    const costs = costsOf(options, wishes);
    usable = Math.max(usable, Math.min(DECK_SIZE, costs.length));
    if (costs.length < DECK_SIZE) continue;
    const least = sum(costs.slice(0, DECK_SIZE));
    cheapest = Math.min(cheapest, least);
    if (least > budget || lacks.length > 0) continue;

    const picks = fillDeck(options, leader.card, budget, wishes);
    const deck = picks
      .map((pick) => ({
        card: pick.option.card,
        quantity: pick.quantity,
        reason: reasonFor(pick, leader.card, wishes.style),
      }))
      .sort(
        (a, b) =>
          (a.card.cost ?? Infinity) - (b.card.cost ?? Infinity) ||
          byNumber(a, b),
      );
    const check = checkDeck(
      { format, leader: leader.card, cards: deck },
      rules,
      on,
    );
    if (verdictOf(check) !== "ready") {
      throw new Error("The suggested deck doesn't pass the rule check.");
    }
    return { outcome: "deck", cards: deck };
  }

  if (usable < DECK_SIZE) {
    lacks.push({
      kind: "cards",
      missing: DECK_SIZE - usable,
      usable,
      unpriced:
        budgetCents === null
          ? 0
          : playable.filter(
              ({ priceCents, owned, copies }) =>
                priceCents === null && owned < copies,
            ).length,
      unchecked,
    });
  } else if (cheapest > budget && lacks.length === 0) {
    lacks.push({
      kind: "budget",
      shortCents: cheapest - budget,
      cheapestCents: cheapest + leaderCents,
    });
  }
  return { outcome: "none", lacks };
};
