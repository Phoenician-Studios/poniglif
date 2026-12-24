import { expect, it } from "vitest";
import { skippedText, totalSkipped } from "./wording";

it("lists the skipped rows by reason", () => {
  expect(skippedText({ game: 1, graded: 1, japanese: 1 })).toBe(
    "1 card from another game, 1 graded card and 1 Japanese card",
  );
  expect(skippedText({ watched: 2, language: 1200 })).toBe(
    "1,200 cards in other languages and 2 cards on your watchlist",
  );
  expect(totalSkipped({ watched: 2, language: 1200 })).toBe(1202);
});
