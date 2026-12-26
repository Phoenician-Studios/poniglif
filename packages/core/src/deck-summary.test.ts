import { describe, expect, it } from "vitest";
import { type CardType, sharesColor } from "./deck";
import {
  averageCost,
  copyNameOf,
  costCurve,
  countByColor,
  countByType,
  countCards,
} from "./deck-summary";

const entry = (
  quantity: number,
  cost: number | null,
  colors = ["Red"],
  type: CardType = "character",
) => ({ quantity, card: { cost, colors, type } });

describe("a deck's numbers", () => {
  it("counts copies, not card numbers", () => {
    expect(countCards([])).toBe(0);
    expect(countCards([entry(4, 1), entry(3, 2)])).toBe(7);
  });

  it("averages the play cost of every copy that has one", () => {
    expect(averageCost([entry(3, 1), entry(1, 5), entry(4, null)])).toBe(2);
    expect(averageCost([entry(4, null)])).toBeNull();
  });

  it("counts cards of each play cost from 1 to 10", () => {
    const curve = costCurve([entry(4, 1), entry(2, 1), entry(3, 7)]);

    expect(curve.map(({ cost }) => cost)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
    ]);
    expect(curve.map(({ count }) => count)).toEqual([
      6, 0, 0, 0, 0, 0, 3, 0, 0, 0,
    ]);
  });

  it("adds a cost of 0 or above 10 only when a card has it", () => {
    const curve = costCurve([entry(1, 0), entry(2, 12), entry(4, null)]);

    expect(curve[0]).toEqual({ cost: 0, count: 1 });
    expect(curve.at(-1)).toEqual({ cost: 12, count: 2 });
    expect(curve.reduce((sum, { count }) => sum + count, 0)).toBe(3);
  });

  it("counts a card with two colors for both", () => {
    expect(countByColor([entry(4, 1), entry(2, 1, ["Red", "Green"])])).toEqual([
      { color: "Red", count: 6 },
      { color: "Green", count: 2 },
    ]);
  });

  it("counts characters, events and stages", () => {
    expect(
      countByType([entry(1, 1, ["Red"], "stage"), entry(4, 1), entry(3, 1)]),
    ).toEqual([
      { type: "character", count: 7 },
      { type: "stage", count: 1 },
    ]);
  });
});

describe("a card and a Leader", () => {
  it("fit when they have a color in common", () => {
    const leader = { colors: ["Red", "Green"] };

    expect(sharesColor(leader, { colors: ["Green"] })).toBe(true);
    expect(sharesColor(leader, { colors: ["Blue", "Red"] })).toBe(true);
    expect(sharesColor(leader, { colors: ["Blue"] })).toBe(false);
    expect(sharesColor(leader, { colors: [] })).toBe(false);
  });
});

describe("the name of a copy", () => {
  it.each([
    ["Red rush", "Red rush copy"],
    ["x".repeat(40), `${"x".repeat(35)} copy`],
    [`${"x".repeat(34)} yyyyy`, `${"x".repeat(34)} copy`],
    [`${"x".repeat(34)}🏴‍☠️`, `${"x".repeat(34)} copy`],
  ])("of %s is %s", (name, copy) => {
    expect(copyNameOf(name)).toBe(copy);
  });
});
