import {
  type DeckFormat,
  type DeckWishes,
  PLAY_STYLES,
  type PlayStyle,
  parseUsd,
} from "@poniglif/core";
import { generateHref } from "./hrefs";

/** What a collector can choose before a deck is suggested. */
export type SuggestionChoices = {
  /** Undefined until one is picked. */
  leaderNumber: string | undefined;
  format: DeckFormat;
  style: PlayStyle;
  onlyOwned: boolean;
  /** As it was typed, in dollars. Empty for no limit. */
  budget: string;
  /** 0 for the first deck. Goes up with every "Try another". */
  variation: number;
};

export const HIGHEST_VARIATION = 999;

/** Reads the choices from an address. Anything unknown is the usual choice. */
export const parseChoices = (
  valueOf: (name: string) => string | undefined,
): SuggestionChoices => {
  const variation = Number(valueOf("try") ?? 0);
  return {
    leaderNumber: valueOf("leader") || undefined,
    format: valueOf("format") === "extra" ? "extra" : "standard",
    style:
      PLAY_STYLES.find((style) => style === valueOf("style")) ?? "balanced",
    onlyOwned: valueOf("owned") === "true",
    budget: (valueOf("budget") ?? "").trim(),
    variation:
      Number.isInteger(variation) &&
      variation >= 0 &&
      variation <= HIGHEST_VARIATION
        ? variation
        : 0,
  };
};

/** The choices are in the address, so the same address gives the same deck. */
export const suggestionHref = ({
  leaderNumber,
  format,
  style,
  onlyOwned,
  budget,
  variation,
}: SuggestionChoices): string => {
  const parts = new URLSearchParams();
  if (leaderNumber) parts.set("leader", leaderNumber);
  if (format !== "standard") parts.set("format", format);
  parts.set("style", style);
  if (onlyOwned) parts.set("owned", "true");
  // Cards to buy have a budget. The ones that are owned don't.
  else if (budget) parts.set("budget", budget);
  if (variation > 0) parts.set("try", String(variation));
  return `${generateHref}?${parts}`;
};

/** Null for no limit, and undefined if the budget can't be read. */
export const budgetCentsOf = ({
  onlyOwned,
  budget,
}: Pick<SuggestionChoices, "onlyOwned" | "budget">):
  number | null | undefined =>
  onlyOwned || budget.trim() === "" ? null : parseUsd(budget);

/** Undefined if the budget can't be read. */
export const wishesOf = (
  choices: SuggestionChoices,
): DeckWishes | undefined => {
  const { style, onlyOwned, variation } = choices;
  const budgetCents = budgetCentsOf(choices);
  return budgetCents === undefined
    ? undefined
    : { style, onlyOwned, budgetCents, variation };
};
