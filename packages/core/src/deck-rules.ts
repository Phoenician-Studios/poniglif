import { formatDate } from "./dates";
import {
  type CardType,
  DECK_SIZE,
  type DeckCard,
  type DeckEntry,
  type DeckFormat,
  type DeckList,
  MOST_COPIES_IN_DECK,
  sharesColor,
} from "./deck";

/** When something applies, and the official page that says so. */
type Official = {
  /** Plain dates, such as "2026-12-24". Both days are included. */
  startsOn: string;
  endsOn: string | null;
  source: string;
};

export type FormatRule = Official & {
  format: DeckFormat;
  /** The oldest block number allowed. Null allows every block. */
  lowestBlock: number | null;
};

export type CardRestriction = Official &
  (
    | { kind: "banned"; cardNumber: string }
    | { kind: "limited"; cardNumber: string; copies: number }
    | { kind: "banned-pair"; cardNumber: string; otherCardNumber: string }
  );

/** A card with rules of its own. The last two kinds only work on a Leader. */
export type CardDeckRule = Official & { cardNumber: string } & (
    | { kind: "any-copies" }
    /** Counts as this block, whatever is printed on the card. */
    | { kind: "block"; block: number }
    /** Block X, which every format allows. */
    | { kind: "every-format" }
    /** For one type of card, or null for all of them. */
    | { kind: "highest-cost"; cost: number; cardType: CardType | null }
    | { kind: "only-trait"; trait: string }
  );

export type DeckRules = {
  /** The day someone last compared these with the official site. */
  checkedOn: string;
  formats: FormatRule[];
  restrictions: CardRestriction[];
  cardRules: CardDeckRule[];
};

export type DeckProblem = {
  kind:
    | "no-leader"
    | "deck-size"
    | "banned"
    | "limited"
    | "banned-pair"
    | "copies"
    | "color"
    | "block"
    | "leader-rule";
  /** The card's name, or what to do when it's about the whole deck. */
  title: string;
  reason: string;
  /** Empty when it's about the whole deck. */
  cardNumbers: string[];
  /** How many copies can stay. Null when taking out copies isn't the answer. */
  keep: number | null;
  /** The official page, for rules that come from a list. */
  source: string | null;
};

/**
 * Something we can't tell, because the catalog doesn't have the detail, or
 * because the official rules for the format aren't loaded.
 */
export type UncheckedRule = {
  kind: "color" | "block" | "cost" | "trait" | "official-rules";
  reason: string;
  /** Empty when it's about the whole deck. */
  cardNumbers: string[];
};

export type DeckCheck = {
  problems: DeckProblem[];
  /** A deck with any of these isn't known to be legal. */
  unchecked: UncheckedRule[];
};

const PLURALS: Record<CardType, string> = {
  leader: "Leaders",
  character: "Characters",
  event: "Events",
  stage: "Stages",
  don: "DON!! cards",
};

const FORMAT_NAMES: Record<DeckFormat, string> = {
  standard: "Standard",
  extra: "Extra",
};

const isActive = ({ startsOn, endsOn }: Official, on: string): boolean =>
  startsOn <= on && (endsOn === null || on <= endsOn);

const cardCount = (count: number) =>
  `${count} ${count === 1 ? "card" : "cards"}`;

const copies = (count: number) => `${count} ${count === 1 ? "copy" : "copies"}`;

/** Such as "red and green". */
export const colorsText = (colors: string[]): string =>
  colors.map((color) => color.toLowerCase()).join(" and ");

const sameText = (some: string, other: string) =>
  some.toLowerCase() === other.toLowerCase();

const sizeProblem = (entries: DeckEntry[]): DeckProblem[] => {
  const size = entries.reduce((sum, { quantity }) => sum + quantity, 0);
  if (size === DECK_SIZE) return [];
  return [
    {
      kind: "deck-size",
      title:
        size < DECK_SIZE
          ? `Add ${DECK_SIZE - size} more ${size === DECK_SIZE - 1 ? "card" : "cards"}`
          : `Take out ${cardCount(size - DECK_SIZE)}`,
      reason: `A deck needs exactly ${DECK_SIZE}, and this one has ${size}.`,
      cardNumbers: [],
      keep: null,
      source: null,
    },
  ];
};

const NO_LEADER: DeckProblem = {
  kind: "no-leader",
  title: "Pick a Leader",
  reason: "A deck needs exactly 1 Leader.",
  cardNumbers: [],
  keep: null,
  source: null,
};

/** The oldest block a format allows on one day. Null allows every block. */
export const lowestBlockIn = (
  format: DeckFormat,
  rules: DeckRules,
  on: string,
): number | null | undefined =>
  rules.formats.find((rule) => rule.format === format && isActive(rule, on))
    ?.lowestBlock;

/** Whether a card's own text lifts the limit on its copies. */
export const allowsAnyCopies = (
  { number }: Pick<DeckCard, "number">,
  rules: DeckRules | undefined,
  on: string,
): boolean =>
  (rules?.cardRules ?? []).some(
    (rule) =>
      rule.kind === "any-copies" &&
      rule.cardNumber === number &&
      isActive(rule, on),
  );

/** The rules that apply on one day, with quick answers about one card. */
const rulesOn = (rules: DeckRules, format: DeckFormat, on: string) => {
  const restrictions = rules.restrictions.filter((rule) => isActive(rule, on));
  const cardRules = rules.cardRules.filter((rule) => isActive(rule, on));
  const formatRule = rules.formats.find(
    (rule) => rule.format === format && isActive(rule, on),
  );

  return {
    formatRule,
    pairs: restrictions.filter((rule) => rule.kind === "banned-pair"),
    banOf: ({ number }: DeckCard) =>
      restrictions
        .filter((rule) => rule.kind === "banned")
        .find(({ cardNumber }) => cardNumber === number),
    limitOf: ({ number }: DeckCard) =>
      restrictions
        .filter((rule) => rule.kind === "limited")
        .find(({ cardNumber }) => cardNumber === number),
    rulesOf: ({ number }: DeckCard) =>
      cardRules.filter(({ cardNumber }) => cardNumber === number),
  };
};

type RulesOnDay = ReturnType<typeof rulesOn>;

type MissingDetail = Exclude<UncheckedRule["kind"], "official-rules">;

/** A problem, or the detail that the catalog would need to tell. */
type Finding = DeckProblem | MissingDetail | undefined;

const aboutCard = (
  card: DeckCard,
  kind: DeckProblem["kind"],
  reason: string,
  keep: number | null,
  source: string | null = null,
): DeckProblem => ({
  kind,
  title: card.name,
  reason,
  cardNumbers: [card.number],
  keep,
  source,
});

const checkBan = (
  card: DeckCard,
  keep: number | null,
  rules: RulesOnDay,
): Finding => {
  const ban = rules.banOf(card);
  return (
    ban &&
    aboutCard(
      card,
      "banned",
      `Banned on the official list since ${formatDate(ban.startsOn)}.`,
      keep,
      ban.source,
    )
  );
};

const checkCopies = (
  { card, quantity }: DeckEntry,
  rules: RulesOnDay,
): Finding => {
  const limit = rules.limitOf(card);
  if (limit) {
    return quantity > limit.copies
      ? aboutCard(
          card,
          "limited",
          `Limited to ${copies(limit.copies)} on the official list, and you have ${quantity}.`,
          limit.copies,
          limit.source,
        )
      : undefined;
  }
  const allowsAny = rules
    .rulesOf(card)
    .some(({ kind }) => kind === "any-copies");
  return quantity > MOST_COPIES_IN_DECK && !allowsAny
    ? aboutCard(
        card,
        "copies",
        `A deck can have ${MOST_COPIES_IN_DECK} copies of a card number, and you have ${quantity}.`,
        MOST_COPIES_IN_DECK,
      )
    : undefined;
};

const checkColor = (card: DeckCard, leader: DeckCard): Finding => {
  if (card.colors.length === 0 || leader.colors.length === 0) return "color";
  return sharesColor(leader, card)
    ? undefined
    : aboutCard(
        card,
        "color",
        `This card is ${colorsText(card.colors)}. Your Leader is ${colorsText(leader.colors)}.`,
        0,
      );
};

const checkBlock = (
  card: DeckCard,
  keep: number | null,
  { formatRule, rulesOf }: RulesOnDay,
): Finding => {
  const lowest = formatRule?.lowestBlock ?? null;
  if (!formatRule || lowest === null) return undefined;

  const own = rulesOf(card);
  if (own.some(({ kind }) => kind === "every-format")) return undefined;

  const block =
    own.find((rule) => rule.kind === "block")?.block ?? card.blockNumber;
  if (block === null) return "block";
  return block < lowest
    ? aboutCard(
        card,
        "block",
        `Block ${block} isn’t allowed. ${FORMAT_NAMES[formatRule.format]} allows block ${lowest} and higher.`,
        keep,
        formatRule.source,
      )
    : undefined;
};

/** Leaders print these on the card, such as "only {East Blue} type cards". */
const checkLeaderRule = (
  card: DeckCard,
  leader: DeckCard,
  rule: CardDeckRule,
): Finding => {
  if (rule.kind === "only-trait") {
    if (card.traits.length === 0) return "trait";
    return card.traits.some((trait) => sameText(trait, rule.trait))
      ? undefined
      : aboutCard(
          card,
          "leader-rule",
          `Your Leader, ${leader.name}, allows only ${rule.trait} cards.`,
          0,
          rule.source,
        );
  }
  if (
    rule.kind === "highest-cost" &&
    (rule.cardType === null || rule.cardType === card.type)
  ) {
    if (card.cost === null) return "cost";
    const refused = rule.cardType === null ? "cards" : PLURALS[rule.cardType];
    return card.cost > rule.cost
      ? aboutCard(
          card,
          "leader-rule",
          `Your Leader, ${leader.name}, doesn’t allow ${refused} that cost ${rule.cost + 1} or more.`,
          0,
          rule.source,
        )
      : undefined;
  }
  return undefined;
};

const checkPairs = (inDeck: DeckCard[], rules: RulesOnDay): DeckProblem[] =>
  rules.pairs.flatMap(({ cardNumber, otherCardNumber, source }) => {
    const card = inDeck.find(({ number }) => number === cardNumber);
    const other = inDeck.find(({ number }) => number === otherCardNumber);
    return card && other
      ? [
          {
            kind: "banned-pair" as const,
            title: `${card.name} with ${other.name}`,
            reason: "These two can’t be in the same deck. Keep one of them.",
            cardNumbers: [card.number, other.number],
            keep: null,
            source,
          },
        ]
      : [];
  });

const NO_RULES: DeckRules = {
  checkedOn: "",
  formats: [],
  restrictions: [],
  cardRules: [],
};

const UNCHECKED_REASONS: Record<UncheckedRule["kind"], string> = {
  "official-rules": "The official rules for this format aren’t loaded.",
  color: "We don’t know the color of every card.",
  block: "We don’t know the block number of every card.",
  cost: "We don’t know the cost of every card, and your Leader limits it.",
  trait: "We don’t know the type of every card, and your Leader limits it.",
};

/**
 * Compares a deck with the official rules on one day, such as "2026-12-24".
 * Lists everything that's wrong at once. A detail the catalog doesn't have is
 * listed as unchecked, never as a problem. So is everything official when the
 * rules aren't loaded.
 */
export const checkDeck = (
  { format, leader, cards }: DeckList,
  rules: DeckRules | undefined,
  on: string,
): DeckCheck => {
  const today = rulesOn(rules ?? NO_RULES, format, on);
  // A card that was taken out can stay in the list with no copies.
  const entries = cards.filter(({ quantity }) => quantity > 0);
  const problems: DeckProblem[] = [];
  const unknown = new Map<UncheckedRule["kind"], Set<string>>();
  if (!today.formatRule) unknown.set("official-rules", new Set());

  const note = (card: DeckCard, ...findings: Finding[]) => {
    for (const finding of findings) {
      if (typeof finding === "string") {
        const cardNumbers = unknown.get(finding) ?? new Set();
        unknown.set(finding, cardNumbers.add(card.number));
      } else if (finding) problems.push(finding);
    }
  };

  if (leader) {
    note(
      leader,
      checkBan(leader, null, today),
      checkBlock(leader, null, today),
    );
  } else problems.push(NO_LEADER);
  problems.push(...sizeProblem(entries));

  for (const entry of entries) {
    const { card } = entry;
    note(card, checkBan(card, 0, today), checkCopies(entry, today));
    if (leader) {
      note(
        card,
        checkColor(card, leader),
        ...today
          .rulesOf(leader)
          .map((rule) => checkLeaderRule(card, leader, rule)),
      );
    }
    note(card, checkBlock(card, 0, today));
  }

  const inDeck = entries.map(({ card }) => card);
  problems.push(...checkPairs(leader ? [leader, ...inDeck] : inDeck, today));

  return {
    problems,
    unchecked: [...unknown].map(([kind, cardNumbers]) => ({
      kind,
      reason: UNCHECKED_REASONS[kind],
      cardNumbers: [...cardNumbers],
    })),
  };
};

/**
 * What to call a deck. It's a draft until it has a Leader and 50 cards, and
 * "unchecked" when nothing is wrong but something couldn't be checked.
 */
export type DeckVerdict = "ready" | "draft" | "not-legal" | "unchecked";

export const verdictOf = ({ problems, unchecked }: DeckCheck): DeckVerdict => {
  const isDraft = problems.some(
    ({ kind }) => kind === "no-leader" || kind === "deck-size",
  );
  if (isDraft) return "draft";
  if (problems.length > 0) return "not-legal";
  return unchecked.length > 0 ? "unchecked" : "ready";
};
