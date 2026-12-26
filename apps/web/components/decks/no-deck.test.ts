import type { DeckLack } from "@poniglif/core";
import { expect, it } from "vitest";
import { wayOutOf } from "./no-deck";
import type { SuggestionChoices } from "./suggestion-choices";

const choices = (
  changes: Partial<SuggestionChoices> = {},
): SuggestionChoices => ({
  leaderNumber: "TS01-001",
  format: "standard",
  style: "fast",
  onlyOwned: false,
  budget: "",
  variation: 2,
  ...changes,
});

const cards = (changes: object = {}): DeckLack => ({
  kind: "cards",
  missing: 10,
  usable: 40,
  unpriced: 0,
  unchecked: 0,
  ...changes,
});

it("offers other cards when only owned ones were allowed", () => {
  expect(
    wayOutOf(
      [{ kind: "leader-not-owned" }, cards()],
      choices({ onlyOwned: true }),
    ),
  ).toEqual({ name: "Use other cards", choices: choices({ variation: 0 }) });
});

it("offers a budget in whole dollars that's enough", () => {
  expect(
    wayOutOf(
      [{ kind: "budget", shortCents: 401, cheapestCents: 1401 }],
      choices({ budget: "10" }),
    ),
  ).toEqual({
    name: "Raise it to $15",
    choices: choices({ budget: "15", variation: 0 }),
  });
});

it("offers to drop the budget, then another format", () => {
  expect(
    wayOutOf([cards({ unpriced: 3, unchecked: 3 })], choices({ budget: "10" }))
      ?.choices.budget,
  ).toBe("");
  expect(
    wayOutOf([{ kind: "leader-unpriced" }], choices({ budget: "10" }))?.name,
  ).toBe("Drop the budget");
  expect(wayOutOf([cards({ unchecked: 3 })], choices())?.choices.format).toBe(
    "extra",
  );
});

it("offers nothing when no choice helps", () => {
  expect(wayOutOf([cards()], choices())).toBeUndefined();
  expect(wayOutOf([{ kind: "rules" }], choices())).toBeUndefined();
});
