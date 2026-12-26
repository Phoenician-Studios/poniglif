/*
 * Decides which printing an eBay sale was of. Sellers write titles by hand, and
 * many call the regular card "Alt Art", so a title isn't enough: the price has
 * to fit too. A sale that doesn't fit exactly one printing is set aside.
 */

export type SaleToMatch = {
  title: string;
  priceCents: number;
  /** What the provider worked out from the title, when it did. */
  isGraded?: boolean;
  /** Such as "en" or "ja". Empty when the title doesn't say. */
  language?: string | null;
  isLot?: boolean;
};

export type MatchablePrinting = {
  id: string;
  /** Such as "Regular", "Alternate Art, Manga" or "SP, Gold". */
  variant: string;
  setCode: string;
  setName: string;
  /** What it roughly sells for, from another source. Null when unknown. */
  referenceCents: number | null;
};

export type MatchableCard = {
  number: string;
  name: string;
  /** Every version of the card, so none is overlooked. */
  printings: MatchablePrinting[];
};

/** Sales we don't track. They're counted and not kept. */
export type LeftOutReason =
  "graded" | "not-english" | "lot" | "not-a-card" | "other-card";

/** Sales that might be one of ours, but we can't tell which. */
export type SetAsideReason =
  | "no-card-number"
  | "name-differs"
  | "unknown-version"
  | "several-printings"
  | "no-reference-price"
  | "price-differs";

export type SaleMatch =
  | { outcome: "matched"; printingId: string }
  | { outcome: "left-out"; reason: LeftOutReason }
  | { outcome: "set-aside"; reason: SetAsideReason };

/** A sale fits a printing at about half to twice its reference price. */
const MOST_TIMES_REFERENCE = 2;

/**
 * Printings priced closer together than this can't be told apart by price, so
 * the title decides.
 */
const SAME_PRICE_TIMES = 1.25;

/**
 * Added to both prices when they're compared. Nobody sells a 20-cent card on
 * eBay for 20 cents, so a dollar or two says nothing about which card it is.
 */
const SMALL_CHANGE_CENTS = 200;

const GRADED =
  /\b(?:psa|bgs|cgc|sgc|tag|ars|cgg|ags|hga|gma|mnt|beckett)\b(?: \w+){0,3} (?:10|[1-9])\b|\bace (?:grade )?(?:10|[89])\b|\b(?:graded|grade ?\d+|slab(?:bed)?|gem mi?n?t|black label)\b/;

const NOT_ENGLISH =
  /\b(?:japan\w*|japon\w*|giappon\w*|jpn?|jap|korea\w*|kor|chin(?:a|ese|esisch|ois)|french|francais|thai|indonesian?)\b|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

/** Flags are symbols, so they're gone once a title is split into words. */
const FOREIGN_FLAG = /🇯🇵|🇰🇷|🇨🇳|🇫🇷|🇹🇭|🇮🇩/u;

const LOT =
  /\b(?:lots?|bundle|play ?set|mystery|repack|complete set|set of \d+|(?:you|u) (?:pick|choose)|(?:pick|choose) (?:your|a|from)|[2-9] ?x|x ?[2-9]|\d+ cards)\b/;

const NOT_A_CARD =
  /\b(?:prox(?:y+|ies)|custom\w*|replica|fan ?art|diy|orica|(?:phone |iphone |art |acrylic )?cases?|sleeves?|playmat|binder|stickers?|keychain|magnet|digital|metal|booster box|sealed (?:box|pack|case|deck|product)|empty|code card)\b/;

/** What tells versions of a card apart, in the words sellers use. */
const FEATURES = {
  manga: /\bmanga\b/,
  special: /\b(?:sp|special)\b/,
  wanted: /\bwanted\b/,
  parallel: /\b(?:alt(?:ernat(?:e|ive))?(?: ?arts?)?|aa|parallel)\b/,
  "full art": /\bfull ?art\b/,
  reprint: /\breprint(?:ed)?\b/,
  "jolly roger": /\bjolly roger\b/,
  textured: /\btextured?\b/,
  gold: /\bgold\b/,
  signature: /\bsignature\b/,
  signed: /\b(?:signed|autograph(?:ed)?|auto)\b/,
  mistake: /\b(?:error|misprint|miscut)\b/,
  serial: /\bserial(?:ized)?\b/,
  anniversary: /\banniversar\w+\b/,
  "1st anniversary": /\b(?:1st|first|1) (?:\w+ )?anniversar\w+\b/,
  "2nd anniversary": /\b(?:2nd|second|2) (?:\w+ )?anniversar\w+\b/,
  "3rd anniversary": /\b(?:3rd|third|3) (?:\w+ )?anniversar\w+\b/,
  "4th anniversary": /\b(?:4th|fourth|4) (?:\w+ )?anniversar\w+\b/,
  winner: /\bwinners?\b/,
  finalist: /\bfinalists?\b/,
  participant: /\bparticipa\w+\b/,
  judge: /\bjudge\b/,
  championship: /\b(?:champion(?:ship)?s?|cs)\b/,
  trophy: /\btrophy\b/,
  regional: /\bregionals?\b/,
  online: /\bonline\b/,
  offline: /\boffline\b/,
  "treasure cup": /\btreasure cup\b/,
  tournament: /\btournament\b/,
  "sealed battle": /\bsealed battle\b/,
  celebration: /\bcelebration\b/,
  "gift collection": /\bgift collection\b/,
  "card collection": /\b(?:premium card collection|best selection)\b/,
  "promotion pack": /\bpromotion pack\b/,
  "pre-release": /\bpre ?release\b/,
  demo: /\bdemo\b/,
  "learn together": /\blearn together\b/,
  "ultra deck": /\b(?:ultra deck|three captains)\b/,
  "starter deck": /\bstarter deck\b/,
  "premium booster": /\b(?:premium booster|prb)\b/,
  promo: /\bpromo(?:s|tion|tional)?\b/,
} satisfies Record<string, RegExp>;

type Feature = keyof typeof FEATURES;

/** A manga version is also a parallel, so a seller may write either or both. */
const IMPLIED: Partial<Record<Feature, Feature[]>> = {
  manga: ["parallel"],
  special: ["parallel"],
  wanted: ["special", "parallel"],
  "full art": ["parallel"],
  "promotion pack": ["promo"],
};

/** Lowercase words without accents or punctuation, such as "monkey d luffy". */
const toWords = (text: string): string =>
  text
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

const featuresIn = (words: string): Set<Feature> =>
  new Set(
    (Object.keys(FEATURES) as Feature[]).filter((feature) =>
      FEATURES[feature].test(words),
    ),
  );

const withImplied = (features: Set<Feature>): Set<Feature> =>
  new Set(
    [...features].flatMap((feature) => [feature, ...(IMPLIED[feature] ?? [])]),
  );

const CARD_NUMBER = /\b([A-Z]{2,4}\d{2}) ?[-–]? ?(\d{3})\b|\bP ?- ?(\d{3})\b/g;

/** Capital letters with single spaces, which CARD_NUMBER expects. */
const toCapitals = (title: string): string =>
  title.toUpperCase().replace(/\s+/g, " ");

/** Every different card number in a title, such as "OP05-119". */
export const cardNumbersIn = (title: string): string[] => [
  ...new Set(
    [...toCapitals(title).matchAll(CARD_NUMBER)].map(
      ([, set, number, promo]) => (set ? `${set}-${number}` : `P-${promo}`),
    ),
  ),
];

const SET_KINDS = ["OP", "EB", "PRB", "ST", "LT"];

/** Set codes that aren't part of a card number, such as "OP13" or "ST-31". */
const setCodesIn = (title: string, printings: MatchablePrinting[]) => {
  const kinds = new Set([
    ...SET_KINDS,
    ...printings.flatMap(({ setCode }) => /^[A-Z]+(?=\d)/.exec(setCode) ?? []),
  ]);
  return [
    ...toCapitals(title)
      .replace(CARD_NUMBER, " ")
      .matchAll(/\b([A-Z]{2,4})[- ]?(\d{2})\b/g),
  ].flatMap(([, kind, number]) =>
    kind && kinds.has(kind) ? [`${kind}${number}`] : [],
  );
};

/** Only the longest, because "The Best" is also in "The Best Vol. 2". */
const setNamesIn = (words: string, printings: MatchablePrinting[]) => {
  const named = [...new Set(printings.map(({ setName }) => toWords(setName)))]
    .map((name) => name.replace(/^(?:op|eb|prb|st|lt) ?\d{2} /, ""))
    .filter((name) => name && ` ${words} `.includes(` ${name} `));
  return named.filter(
    (name) => !named.some((other) => other !== name && other.includes(name)),
  );
};

const leftOutReason = (
  { title, isGraded, language, isLot }: SaleToMatch,
  words: string,
  cardNumber: string,
): LeftOutReason | undefined => {
  if (isGraded || GRADED.test(words)) return "graded";
  if (
    (language && language !== "en") ||
    NOT_ENGLISH.test(words) ||
    FOREIGN_FLAG.test(title)
  ) {
    return "not-english";
  }
  const numbers = cardNumbersIn(title);
  if (isLot || numbers.length > 1 || LOT.test(words)) return "lot";
  if (NOT_A_CARD.test(words)) return "not-a-card";
  if (numbers[0] !== undefined && numbers[0] !== cardNumber) {
    return "other-card";
  }
  return undefined;
};

/** Names like "Monkey.D.Luffy" are written in many ways, so one word will do. */
const namesCard = (words: string, name: string): boolean => {
  const inTitle = new Set(words.split(" "));
  const nameWords = toWords(name).split(" ");
  const telling = nameWords.filter((word) => word.length >= 3);
  return (telling.length ? telling : nameWords).some((word) =>
    inTitle.has(word),
  );
};

type Candidate = MatchablePrinting & {
  /** How many things set it apart that the title doesn't mention. */
  unmentioned: number;
};

/** How many times higher one price is than the other. */
const distance = (oneCents: number, otherCents: number): number => {
  const times =
    (oneCents + SMALL_CHANGE_CENTS) / (otherCents + SMALL_CHANGE_CENTS);
  return Math.max(times, 1 / times);
};

export const matchSale = (
  sale: SaleToMatch,
  card: MatchableCard,
): SaleMatch => {
  const setAside = (reason: SetAsideReason): SaleMatch => ({
    outcome: "set-aside",
    reason,
  });
  const words = toWords(sale.title);

  const reason = leftOutReason(sale, words, card.number);
  if (reason) return { outcome: "left-out", reason };
  if (cardNumbersIn(sale.title).length === 0) return setAside("no-card-number");
  if (!namesCard(words, card.name)) return setAside("name-differs");

  // A printing's own name can hold these words, so they don't tell it apart.
  const ownName = featuresIn(toWords(card.name));
  const said = new Set(
    [...featuresIn(words)].filter((feature) => !ownName.has(feature)),
  );
  const [originalSet] = card.number.split("-");
  const isPromoCard = originalSet === "P";
  const setCodes = setCodesIn(sale.title, card.printings);
  const setNames = setNamesIn(words, card.printings);

  const featuresOf = ({ variant, setName }: MatchablePrinting) => {
    const features = featuresIn(toWords(`${variant} ${setName}`));
    if (isPromoCard) features.add("promo");
    return features;
  };
  // Sellers also call other parallels "full art".
  if (
    said.has("full art") &&
    !card.printings.some((printing) => featuresOf(printing).has("full art"))
  ) {
    said.delete("full art");
    said.add("parallel");
  }
  const saidOrImplied = withImplied(said);

  const candidates = card.printings.flatMap((printing): Candidate[] => {
    const features = featuresOf(printing);
    const known = withImplied(features);
    const isSet = (code: string) => code === printing.setCode;
    const setWords = toWords(printing.setName);
    if (
      [...said].some((feature) => !known.has(feature)) ||
      (setCodes.length > 0 && !setCodes.some(isSet)) ||
      (setNames.length > 0 && !setNames.some((name) => setWords.endsWith(name)))
    ) {
      return [];
    }
    const isElsewhere =
      printing.setCode !== originalSet &&
      !isPromoCard &&
      setCodes.length === 0 &&
      setNames.length === 0;
    const unmentioned = [...features].filter(
      (feature) => !saidOrImplied.has(feature),
    ).length;
    return [{ ...printing, unmentioned: unmentioned + Number(isElsewhere) }];
  });

  const fewest = Math.min(...candidates.map(({ unmentioned }) => unmentioned));
  const closest = candidates.filter(
    ({ unmentioned }) => unmentioned === fewest,
  );
  // A set can have both a "Parallel" and an "Alternate Art".
  const inItsWords = closest.filter(({ variant }) =>
    ` ${words} `.includes(` ${toWords(variant)} `),
  );
  const named = inItsWords.length === 1 ? inItsWords : closest;
  const [printing] = named;
  if (!printing) return setAside("unknown-version");
  if (named.length > 1) return setAside("several-printings");

  const matched: SaleMatch = { outcome: "matched", printingId: printing.id };
  if (card.printings.length === 1 && printing.referenceCents === null) {
    return matched; // There's no other version it could be.
  }

  // Many sellers call the regular card "Alt Art", so it's always a rival.
  const regular = card.printings.find(
    ({ variant, setCode }) => variant === "Regular" && setCode === originalSet,
  );
  const { referenceCents } = printing;
  if (referenceCents === null || regular?.referenceCents === null) {
    return setAside("no-reference-price");
  }
  const away = distance(sale.priceCents, referenceCents);
  if (away > MOST_TIMES_REFERENCE) return setAside("price-differs");

  const isCloser = ({ referenceCents: rivalCents }: MatchablePrinting) =>
    rivalCents !== null &&
    distance(rivalCents, referenceCents) > SAME_PRICE_TIMES &&
    distance(sale.priceCents, rivalCents) < away;
  if ([...candidates, ...(regular ? [regular] : [])].some(isCloser)) {
    return setAside("price-differs");
  }
  return matched;
};
