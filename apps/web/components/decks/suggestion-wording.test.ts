import type { PickReason } from "@poniglif/core";
import { expect, it } from "vitest";
import {
  lackText,
  noDeckText,
  reasonText,
  suggestedNameOf,
} from "./suggestion-wording";

const LEADER = { name: "Juniper", number: "L-1", colors: ["Red", "Green"] };

it.each<[string, PickReason, number]>([
  ["You own it already", { kind: "owned", isEveryCopy: true }, 1],
  ["You own them already", { kind: "owned", isEveryCopy: true }, 4],
  ["You own some already", { kind: "owned", isEveryCopy: false }, 4],
  ["Navy, like your Leader", { kind: "trait", trait: "Navy" }, 4],
  ["Strong counter, +2000", { kind: "counter", counter: 2000 }, 4],
  ["Fills play cost 4", { kind: "cost", cost: 4 }, 4],
])("says %s", (text, reason, quantity) => {
  expect(reasonText({ reason, quantity })).toBe(text);
});

it("cuts a name that's too long for a deck", () => {
  expect(suggestedNameOf("late", { name: "Mira" })).toBe("Late game Mira");
  expect(suggestedNameOf("late", { name: "x".repeat(60) })).toHaveLength(40);
});

it("says what's missing from a collection", () => {
  const lack = {
    kind: "cards",
    missing: 43,
    usable: 7,
    unpriced: 0,
    unchecked: 0,
  } as const;
  expect(lackText(lack, LEADER, true)).toEqual({
    amount: "43",
    title: "more red and green cards",
    why: "You own 7 that fit. A deck needs 50.",
  });
  expect(noDeckText([lack], true)).toContain("The cards you own");
});

it("says which cards were left out", () => {
  const lack = {
    kind: "cards",
    missing: 1,
    usable: 49,
    unpriced: 1,
    unchecked: 12,
  } as const;
  expect(noDeckText([lack], false)).toContain("Too few cards have a price");
  expect(lackText(lack, LEADER, false)).toEqual({
    amount: "1",
    title: "more red and green card",
    why: "We found 49 that fit. A deck needs 50. 1 card has no price yet, so a budget can’t count it. 12 cards are left out because we can’t check them against the rules yet.",
  });
});

it("says how much the budget is short", () => {
  const lack = {
    kind: "budget",
    shortCents: 250,
    cheapestCents: 1250,
  } as const;
  expect(lackText(lack, LEADER, false)).toEqual({
    amount: "$2.50",
    title: "more budget",
    why: "The cheapest legal deck costs $12.50.",
  });
  expect(noDeckText([lack], false)).toContain("over your budget");
});

it("says when a budget can't count the Leader", () => {
  const lack = { kind: "leader-unpriced" } as const;
  expect(lackText(lack, LEADER, false).why).toContain("has no price yet");
  expect(noDeckText([lack], false)).toContain("This Leader has no price");
});
