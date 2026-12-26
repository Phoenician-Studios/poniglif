import { expect, it } from "vitest";
import { stockOfCards } from "./card-stock";

const TODAY = "2026-12-24";

const sale = (cardNumber: string, printingId: string, priceCents: number) => ({
  cardNumber,
  printingId,
  priceCents,
  soldOn: TODAY,
  pricedOn: TODAY,
});

it("uses the cheapest printing that has a Current Price", () => {
  const stock = stockOfCards(
    ["TS01-001", "TS01-002", "TS01-003"],
    new Map([["TS01-001", 5]]),
    [
      sale("TS01-001", "parallel", 9000),
      sale("TS01-001", "regular", 300),
      sale("TS01-001", "regular", 500),
      sale("TS01-002", "only", 45),
    ],
  );

  expect(stock).toEqual([
    { number: "TS01-001", owned: 5, priceCents: 400 },
    { number: "TS01-002", owned: 0, priceCents: 45 },
    { number: "TS01-003", owned: 0, priceCents: null },
  ]);
});

it("works out a price for the day the card's sales were gathered", () => {
  const old = { soldOn: "2026-11-20", pricedOn: "2026-12-20" };
  const stock = stockOfCards(["TS01-001"], new Map(), [
    { ...sale("TS01-001", "regular", 300), ...old },
  ]);
  expect(stock).toEqual([{ number: "TS01-001", owned: 0, priceCents: 300 }]);
});
