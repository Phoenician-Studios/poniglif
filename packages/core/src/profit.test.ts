import { describe, expect, it } from "vitest";
import { sellCopies } from "./copies";
import { realizedProfitOf, saleProfitOf, unrealizedProfitOf } from "./profit";

/** The worked example in OP-7. */
const bought = [
  { purchaseId: "first", quantity: 2, costCents: 500 },
  { purchaseId: "second", quantity: 2, costCents: 800 },
];
const sold = { quantity: 3, priceCents: 1000, feeCents: 300 };

describe("realized profit", () => {
  it("is the sale without the fees and the cost of the oldest copies", () => {
    const copies = sellCopies(bought, 3)!;

    expect(saleProfitOf({ ...sold, copies })).toEqual({
      saleCents: 3000,
      feeCents: 300,
      costCents: 1800,
      profitCents: 900,
      copiesWithoutCost: 0,
    });
  });

  it("changes when the newest copy is sold first", () => {
    const copies = sellCopies(bought, 3, "second")!;

    expect(saleProfitOf({ ...sold, copies }).profitCents).toBe(600);
  });

  it("can be a loss, and counts a free copy as costing nothing", () => {
    const copies = [{ quantity: 1, costCents: 0 }];

    expect(
      saleProfitOf({ quantity: 1, priceCents: 100, feeCents: 250, copies })
        .profitCents,
    ).toBe(-150);
  });

  it("leaves out copies without a cost, with their share of the fees", () => {
    const copies = [
      { quantity: 1, costCents: 500 },
      { quantity: 2, costCents: null },
    ];

    expect(saleProfitOf({ ...sold, copies })).toEqual({
      saleCents: 1000,
      feeCents: 100,
      costCents: 500,
      profitCents: 400,
      copiesWithoutCost: 2,
    });
  });

  it("isn't known when no copy has a cost", () => {
    const copies = [{ quantity: 3, costCents: null }];

    expect(saleProfitOf({ ...sold, copies })).toMatchObject({
      profitCents: null,
      copiesWithoutCost: 3,
    });
  });

  it("adds up over every sale", () => {
    const known = { ...sold, copies: sellCopies(bought, 3)! };
    const unknown = { ...sold, copies: [{ quantity: 3, costCents: null }] };

    expect(realizedProfitOf([known, known, unknown])).toEqual({
      profitCents: 1800,
      copiesWithoutCost: 3,
    });
    expect(realizedProfitOf([unknown])).toEqual({
      profitCents: null,
      copiesWithoutCost: 3,
    });
    expect(realizedProfitOf([])).toEqual({
      profitCents: 0,
      copiesWithoutCost: 0,
    });
  });
});

describe("unrealized profit", () => {
  it("is the current price without the cost of the copies left", () => {
    expect(
      unrealizedProfitOf([
        {
          priceCents: 1200,
          purchases: [
            { remainingQuantity: 0, costCents: 500 },
            { remainingQuantity: 1, costCents: 800 },
          ],
        },
      ]),
    ).toEqual({
      profitCents: 400,
      copiesWithoutCost: 0,
      copiesWithoutPrice: 0,
    });
  });

  it("leaves out copies without a cost or a price, and counts each once", () => {
    expect(
      unrealizedProfitOf([
        {
          priceCents: 1000,
          purchases: [
            { remainingQuantity: 2, costCents: 1500 },
            { remainingQuantity: 3, costCents: null },
          ],
        },
        {
          priceCents: null,
          purchases: [
            { remainingQuantity: 1, costCents: 100 },
            { remainingQuantity: 4, costCents: null },
          ],
        },
      ]),
    ).toEqual({
      profitCents: -1000,
      copiesWithoutCost: 3,
      copiesWithoutPrice: 5,
    });
  });

  it("isn't known when every copy is left out", () => {
    expect(
      unrealizedProfitOf([
        {
          priceCents: null,
          purchases: [{ remainingQuantity: 1, costCents: 100 }],
        },
      ]).profitCents,
    ).toBeNull();
    expect(unrealizedProfitOf([]).profitCents).toBe(0);
  });
});
