import {
  DECK_SIZE,
  type DeckLack,
  type PlayStyle,
  type SuggestedCard,
  colorsText,
  fitDeckName,
  formatUsd,
} from "@poniglif/core";
import { cardsText } from "./wording";

type Named = { name: string; number: string; colors: string[] };

export const STYLES: Record<PlayStyle, { name: string; about: string }> = {
  fast: { name: "Fast", about: "Cheap cards and early attacks" },
  balanced: { name: "Balanced", about: "A bit of everything" },
  late: { name: "Late game", about: "Bigger cards that win slowly" },
};

/** Such as "Fast Roronoa Zoro". */
export const suggestedNameOf = (style: PlayStyle, leader: { name: string }) =>
  fitDeckName(`${STYLES[style].name} ${leader.name}`);

/** Why a card is in a suggested deck, in a few words. */
export const reasonText = ({
  reason,
  quantity,
}: Pick<SuggestedCard<unknown>, "reason" | "quantity">): string => {
  switch (reason.kind) {
    case "owned":
      if (!reason.isEveryCopy) return "You own some already";
      return quantity === 1 ? "You own it already" : "You own them already";
    case "finisher":
      return "Big late finisher";
    case "trait":
      return `${reason.trait}, like your Leader`;
    case "counter":
      return `Strong counter, +${reason.counter}`;
    case "cheap-event":
      return "Cheap surprise play";
    case "first-turn":
      return "Playable from turn 1";
    case "early":
      return "Early attacker";
    case "cost":
      return `Fills play cost ${reason.cost}`;
    case "filler":
      return `Completes the ${DECK_SIZE} cards`;
  }
};

export type LackText = {
  /** What's missing, as a number or an amount. */
  amount?: string;
  title: string;
  why: string;
};

const are = (count: number) => (count === 1 ? "is" : "are");
const have = (count: number) => (count === 1 ? "has" : "have");

/** What to put in one line about something that's missing. */
export const lackText = (
  lack: DeckLack,
  leader: Named,
  onlyOwned: boolean,
): LackText => {
  switch (lack.kind) {
    case "rules":
      return {
        title: "The official rules",
        why: "They aren’t loaded for this format, so we can’t tell which decks are legal.",
      };
    case "leader-not-legal":
      return {
        amount: "1",
        title: "Leader you can play",
        why: `${leader.name}, ${leader.number}: ${lack.reasons.join(" ")}`,
      };
    case "leader-not-owned":
      return {
        amount: "1",
        title: "Leader",
        why: `You don’t own ${leader.name}, ${leader.number}.`,
      };
    case "leader-unpriced":
      return {
        amount: "1",
        title: "Leader with a price",
        why: `${leader.name}, ${leader.number}, has no price yet, so a budget can’t count it.`,
      };
    case "cards":
      return {
        amount: String(lack.missing),
        title: `more ${colorsText(leader.colors)} ${lack.missing === 1 ? "card" : "cards"}`,
        why: [
          onlyOwned
            ? `You own ${lack.usable} that fit. A deck needs ${DECK_SIZE}.`
            : `We found ${lack.usable} that fit. A deck needs ${DECK_SIZE}.`,
          lack.unpriced > 0 &&
            `${cardsText(lack.unpriced)} ${have(lack.unpriced)} no price yet, so a budget can’t count ${lack.unpriced === 1 ? "it" : "them"}.`,
          lack.unchecked > 0 &&
            `${cardsText(lack.unchecked)} ${are(lack.unchecked)} left out because we can’t check them against the rules yet.`,
        ]
          .filter(Boolean)
          .join(" "),
      };
    case "budget":
      return {
        amount: formatUsd(lack.shortCents),
        title: "more budget",
        why: `The cheapest legal deck costs ${formatUsd(lack.cheapestCents)}.`,
      };
  }
};

/** One sentence that sums up why there's no deck. */
export const noDeckText = (lacks: DeckLack[], onlyOwned: boolean): string => {
  const kinds = lacks.map(({ kind }) => kind);
  if (kinds.includes("rules")) return "We can’t check any deck right now.";
  if (kinds.includes("leader-not-legal")) {
    return "This Leader can’t be played in this format.";
  }
  if (onlyOwned) {
    return "The cards you own aren’t enough for a deck with this Leader.";
  }
  if (kinds.includes("leader-unpriced")) {
    return "This Leader has no price to keep to a budget.";
  }
  if (lacks.some((lack) => lack.kind === "cards" && lack.unpriced > 0)) {
    return "Too few cards have a price to keep to a budget.";
  }
  return kinds.includes("budget")
    ? "Every legal deck with this Leader goes over your budget."
    : "There aren’t enough cards for a deck with this Leader.";
};
