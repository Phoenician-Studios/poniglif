import { describe, expect, it } from "vitest";
import { holdingOf } from "./holding";

describe("holdingOf", () => {
  it("adds up several purchases, each with its own cost", () => {
    expect(
      holdingOf([
        { remainingQuantity: 2, costCents: 3800 },
        { remainingQuantity: 1, costCents: 4450 },
        { remainingQuantity: 1, costCents: 0 },
      ]),
    ).toEqual({ copies: 4, costCents: 12_050 });
  });

  it("has no total cost when one copy's cost is unknown", () => {
    expect(
      holdingOf([
        { remainingQuantity: 2, costCents: 3800 },
        { remainingQuantity: 1, costCents: null },
      ]),
    ).toEqual({ copies: 3, costCents: null });
  });

  it("leaves out purchases that are all sold", () => {
    expect(
      holdingOf([
        { remainingQuantity: 0, costCents: null },
        { remainingQuantity: 1, costCents: 500 },
      ]),
    ).toEqual({ copies: 1, costCents: 500 });
    expect(holdingOf([])).toEqual({ copies: 0, costCents: 0 });
  });
});
