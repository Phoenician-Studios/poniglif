import { describe, expect, it } from "vitest";
import {
  type SuggestionChoices,
  parseChoices,
  suggestionHref,
  wishesOf,
} from "./suggestion-choices";

const choices = (
  changes: Partial<SuggestionChoices> = {},
): SuggestionChoices => ({
  leaderNumber: "TS01-001",
  format: "standard",
  style: "balanced",
  onlyOwned: false,
  budget: "",
  variation: 0,
  ...changes,
});

const parse = (address: string) => {
  const params = new URLSearchParams(address.split("?")[1]);
  return parseChoices((name) => params.get(name) ?? undefined);
};

describe("the choices in an address", () => {
  it.each([
    choices(),
    choices({ format: "extra", style: "late", budget: "12.50", variation: 3 }),
    choices({ onlyOwned: true, style: "fast" }),
  ])("come back the same", (chosen) => {
    expect(parse(suggestionHref(chosen))).toEqual(chosen);
  });

  it("are the usual ones when they make no sense", () => {
    expect(parse("?leader=&format=x&style=x&owned=x&try=-1")).toEqual(
      choices({ leaderNumber: undefined }),
    );
    expect(parse("?leader=TS01-001&try=1.5")).toEqual(choices());
  });

  it("leave out a budget when nothing has to be bought", () => {
    expect(
      parse(suggestionHref(choices({ onlyOwned: true, budget: "abc" }))).budget,
    ).toBe("");
  });
});

describe("the budget", () => {
  it("can be empty, an amount or a mistake", () => {
    expect(wishesOf(choices())?.budgetCents).toBeNull();
    expect(wishesOf(choices({ budget: "0" }))?.budgetCents).toBe(0);
    expect(wishesOf(choices({ budget: "$12.50" }))?.budgetCents).toBe(1250);
    expect(wishesOf(choices({ budget: "-5" }))).toBeUndefined();
    expect(
      wishesOf(choices({ budget: "-5", onlyOwned: true }))?.budgetCents,
    ).toBeNull();
  });
});
