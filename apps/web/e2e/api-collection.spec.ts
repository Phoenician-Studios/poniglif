import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const COLLECTION = "/api/v1/collection";

test("the collection API needs a signed-in collector", async ({ request }) => {
  expect((await request.get(COLLECTION)).status()).toBe(401);
});

test("a collector's holdings through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;
  const empty = await request.get(COLLECTION);
  expect(empty.headers()["cache-control"]).toBe("private, no-store");
  expect(await empty.json()).toEqual({
    holdings: [],
    total: 0,
    copies: 0,
    valueCents: null,
    unrealized: {
      profitCents: 0,
      copiesWithoutCost: 0,
      copiesWithoutPrice: 0,
    },
    realized: { profitCents: 0, copiesWithoutCost: 0 },
    page: 1,
    pageSize: 60,
  });

  for (const [printingId, quantity, costCents] of [
    ["tobin-regular", 2, 800],
    ["tobin-regular", 1, 500],
    ["mira-parallel", 1, null],
  ] as const) {
    const added = await request.post("/api/v1/purchases", {
      data: { printingId, quantity, costCents, purchasedOn: "2026-03-14" },
    });
    expect(added.status()).toBe(201);
  }

  // The sample sales of this card average $12.00 without the unusual one.
  const all = await (await request.get(COLLECTION)).json();
  expect(all).toMatchObject({
    total: 2,
    copies: 4,
    valueCents: 3600,
    unrealized: { profitCents: 1500, copiesWithoutPrice: 1 },
  });
  expect(all.holdings).toMatchObject([
    {
      printing: { id: "tobin-regular", name: "Tobin Reed" },
      copies: 3,
      costCents: 2100,
      priceCents: 1200,
      valueCents: 3600,
      gainCents: 1500,
    },
    {
      printing: { id: "mira-parallel" },
      copies: 1,
      costCents: null,
      priceCents: null,
      valueCents: null,
      gainCents: null,
    },
  ]);
  expect(all.holdings[0]).not.toHaveProperty("purchases");

  const byName = await (await request.get(`${COLLECTION}?sort=name`)).json();
  expect(byName.holdings[0].printing.id).toBe("mira-parallel");
  const second = await (await request.get(`${COLLECTION}?page=2`)).json();
  expect(second).toMatchObject({ holdings: [], total: 2, page: 2 });
  for (const query of ["?sort=color", "?page=0"]) {
    expect((await request.get(COLLECTION + query)).status()).toBe(400);
  }

  const sold = await request.post("/api/v1/disposals", {
    data: {
      printingId: "tobin-regular",
      quantity: 3,
      priceCents: 1000,
      feeCents: 50,
      soldOn: "2026-08-22",
    },
  });
  expect(sold.status()).toBe(201);
  expect(await (await request.get(COLLECTION)).json()).toMatchObject({
    total: 1,
    valueCents: null,
    unrealized: {
      profitCents: null,
      copiesWithoutCost: 0,
      copiesWithoutPrice: 1,
    },
    realized: { profitCents: 850, copiesWithoutCost: 0 },
  });
});
