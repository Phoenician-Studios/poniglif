import type { DisposalWithCopies, Purchase } from "@poniglif/db";
import { expect, it } from "vitest";
import { getCollectionDetails } from "./collection-details";

const NOW = new Date("2026-12-24T12:00:00Z");

const purchase = (
  id: string,
  remainingQuantity: number,
  costCents: number | null,
  createdAt: string,
): Purchase => ({
  id,
  userId: "ana",
  printingId: id,
  quantity: 9,
  remainingQuantity,
  costCents,
  purchasedOn: "2026-01-01",
  condition: "near_mint",
  createdAt: new Date(createdAt),
});

const owned = (id: string, purchases: Purchase[]) => ({
  printing: {
    id,
    name: id,
    cardNumber: "TS01-001",
    setCode: "TS01",
    setName: "Lantern Sea",
    rarity: "C",
    variant: "Regular",
    imageUrl: null,
  },
  purchases,
});

const collectionWith = (
  printings: ReturnType<typeof owned>[],
  prices: [string, number][],
  sales: DisposalWithCopies[] = [],
) => ({
  listDisposals: async () => sales,
  listOwnedPrintings: async () => printings,
  listMarketSalesOfOwned: async (today: string) =>
    prices.map(([printingId, priceCents]) => ({
      printingId,
      priceCents,
      soldOn: today,
      pricedOn: today,
    })),
});

it("adds up each card and the whole collection", async () => {
  const collection = collectionWith(
    [
      owned("cheap", [purchase("a", 1, null, "2026-05-01")]),
      owned("dear", [
        purchase("b", 1, 500, "2026-02-01"),
        purchase("c", 2, 800, "2026-03-01"),
      ]),
      owned("never-sold", [purchase("d", 1, 100, "2026-04-01")]),
    ],
    [
      ["dear", 900],
      ["dear", 1100],
      ["cheap", 50],
    ],
  );

  const details = await getCollectionDetails(collection, "value", NOW);

  expect(details).toMatchObject({ copies: 5, valueCents: 3050 });
  expect(details.holdings.map(({ printing }) => printing.id)).toEqual([
    "dear",
    "cheap",
    "never-sold",
  ]);
  expect(details.holdings).toMatchObject([
    {
      copies: 3,
      costCents: 2100,
      priceCents: 1000,
      isLowData: true,
      valueCents: 3000,
      gainCents: 900,
      addedAt: new Date("2026-03-01"),
    },
    { costCents: null, valueCents: 50, gainCents: null },
    { priceCents: null, valueCents: null, gainCents: null },
  ]);
});

it("adds up the profit, and counts the copies it leaves out", async () => {
  const sold = (quantity: number, costCents: number | null) => ({
    id: `sale-${quantity}`,
    userId: "ana",
    printingId: "dear",
    quantity,
    priceCents: 1000,
    feeCents: 200,
    soldOn: "2026-11-01",
    createdAt: NOW,
    copies: [
      { purchaseId: "b", quantity, costCents, purchasedOn: "2026-02-01" },
    ],
  });
  const collection = collectionWith(
    [
      owned("dear", [
        purchase("b", 1, 500, "2026-02-01"),
        purchase("c", 2, null, "2026-03-01"),
      ]),
      owned("never-sold", [purchase("d", 4, 100, "2026-04-01")]),
    ],
    [["dear", 1000]],
    [sold(2, 300), sold(3, null)],
  );

  expect(await getCollectionDetails(collection, "value", NOW)).toMatchObject({
    unrealized: {
      profitCents: 500,
      copiesWithoutCost: 2,
      copiesWithoutPrice: 4,
    },
    realized: { profitCents: 1200, copiesWithoutCost: 3 },
  });
});

it("doesn't say a collection without prices is worth nothing", async () => {
  const collection = collectionWith(
    [owned("never-sold", [purchase("a", 1, 100, "2026-04-01")])],
    [],
  );

  expect(
    (await getCollectionDetails(collection, "value", NOW)).valueCents,
  ).toBeNull();
});
