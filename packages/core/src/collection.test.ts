import { describe, expect, it } from "vitest";
import { COLLECTION_SORTS, sortHoldings, worthOf } from "./index";

describe("what a holding is worth", () => {
  it("is the Current Price of every copy, and the gain is that minus the Cost", () => {
    expect(worthOf({ copies: 2, costCents: 8250 }, 5232)).toEqual({
      valueCents: 10464,
      gainCents: 2214,
    });
    expect(worthOf({ copies: 1, costCents: 500 }, 200).gainCents).toBe(-300);
  });

  it("isn't guessed without a price or a Cost", () => {
    expect(worthOf({ copies: 2, costCents: 100 }, null)).toEqual({
      valueCents: null,
      gainCents: null,
    });
    expect(worthOf({ copies: 2, costCents: null }, 100)).toEqual({
      valueCents: 200,
      gainCents: null,
    });
  });

  it("counts a price or a Cost of zero as known", () => {
    expect(worthOf({ copies: 2, costCents: 0 }, 0)).toEqual({
      valueCents: 0,
      gainCents: 0,
    });
  });
});

describe("sorting a collection", () => {
  const holding = (
    id: string,
    name: string,
    valueCents: number | null,
    gainCents: number | null,
    day: number,
  ) => ({
    printing: { id, name, cardNumber: "TS01-001", variant: "Regular" },
    valueCents,
    gainCents,
    addedAt: new Date(Date.UTC(2026, 0, day)),
  });
  const holdings = [
    holding("no-price", "Dora", null, null, 4),
    holding("loss", "Cleo", 900, -50, 3),
    holding("no-cost", "barnaby", 500, null, 2),
    holding("gain", "Ámbar", 100, 100, 1),
  ];

  it("puts the highest or latest first, and what isn't known last", () => {
    const orders = COLLECTION_SORTS.map((sort) => [
      sort,
      sortHoldings(holdings, sort).map(({ printing }) => printing.id),
    ]);
    expect(Object.fromEntries(orders)).toEqual({
      value: ["loss", "no-cost", "gain", "no-price"],
      gain: ["gain", "loss", "no-cost", "no-price"],
      newest: ["no-price", "loss", "no-cost", "gain"],
      name: ["gain", "no-cost", "loss", "no-price"],
    });
  });

  it("keeps equal ones in order of name, then card number and version", () => {
    const equal = (id: string, cardNumber: string, variant: string) => ({
      ...holding(id, "Tobin", 100, 0, 1),
      printing: { id, name: "Tobin", cardNumber, variant },
    });
    const sorted = sortHoldings(
      [
        equal("c", "TS01-010", "Regular"),
        equal("b", "TS01-002", "Regular"),
        equal("a", "TS01-002", "Parallel"),
      ],
      "value",
    );
    expect(sorted.map(({ printing }) => printing.id)).toEqual(["a", "b", "c"]);
  });
});
