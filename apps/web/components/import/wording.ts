import { formatDate } from "@poniglif/core";
import type { SkipReason, Skipped } from "./read-file";

const count = (total: number, one: string, many: string) =>
  `${total.toLocaleString("en-US")} ${total === 1 ? one : many}`;

export const rowsText = (total: number) => count(total, "row", "rows");

const SKIP_WORDS: Record<SkipReason, [one: string, many: string]> = {
  game: ["card from another game", "cards from other games"],
  graded: ["graded card", "graded cards"],
  japanese: ["Japanese card", "Japanese cards"],
  language: ["card in another language", "cards in other languages"],
  watched: ["card on your watchlist", "cards on your watchlist"],
};

export const totalSkipped = (skipped: Skipped) =>
  Object.values(skipped).reduce((sum, rows) => sum + rows, 0);

/** Such as "1 card from another game and 2 graded cards". */
export const skippedText = (skipped: Skipped): string => {
  const parts = Object.entries(SKIP_WORDS)
    .map(([reason, words]) => ({
      total: skipped[reason as SkipReason] ?? 0,
      words,
    }))
    .filter(({ total }) => total > 0)
    .map(({ total, words }) => count(total, ...words));
  return new Intl.ListFormat("en-GB", { type: "conjunction" }).format(parts);
};

/** The date a purchase from a file gets, or why it gets today's. */
export const dateText = (purchasedOn: string | null) =>
  purchasedOn
    ? formatDate(purchasedOn)
    : "No date in the file, so we’ll use today";
