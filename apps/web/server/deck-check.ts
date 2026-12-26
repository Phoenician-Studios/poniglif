import {
  type DeckCheck,
  type DeckList,
  type DeckRules,
  type DeckVerdict,
  checkDeck,
  toPlainDate,
  verdictOf,
} from "@poniglif/core";
import { findDeckRules } from "@poniglif/db";
import { getDb } from "./db";

export type OfficialRules = {
  /** Undefined when nobody has loaded them. No deck is ready to play then. */
  rules: DeckRules | undefined;
  /** In UTC, like every day on this site. */
  today: string;
};

export const loadDeckRules = async (): Promise<OfficialRules> => ({
  rules: await findDeckRules(getDb()),
  today: toPlainDate(new Date()),
});

export type DeckResult = DeckCheck & { verdict: DeckVerdict };

/** What the official rules say about a saved deck today. */
export const resultOf = (
  deck: DeckList,
  { rules, today }: OfficialRules,
): DeckResult => {
  const check = checkDeck(deck, rules, today);
  return { verdict: verdictOf(check), ...check };
};
