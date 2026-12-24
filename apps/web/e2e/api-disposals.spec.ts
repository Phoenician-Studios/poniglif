import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const PURCHASES = "/api/v1/purchases";
const DISPOSALS = "/api/v1/disposals";
const printingId = "tobin-regular";

const sold = {
  printingId,
  quantity: 3,
  priceCents: 1000,
  feeCents: 300,
  soldOn: "2026-08-22",
};

test("the sales API needs a signed-in collector", async ({ request }) => {
  for (const response of [
    await request.get(DISPOSALS),
    await request.post(DISPOSALS, { data: sold }),
    // It exists, in the sample data.
    await request.get(`${DISPOSALS}/tobin-sold`),
    await request.put(`${DISPOSALS}/tobin-sold`, { data: sold }),
    await request.delete(`${DISPOSALS}/tobin-sold`),
  ]) {
    expect(response.status()).toBe(401);
  }
});

test("a collector's sales through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;
  const buy = async (costCents: number, purchasedOn: string) => {
    const response = await request.post(PURCHASES, {
      data: { printingId, quantity: 2, costCents, purchasedOn },
    });
    return (await response.json()).id as string;
  };
  const first = await buy(500, "2026-02-07");
  const second = await buy(800, "2026-03-14");

  const tooMany = await request.post(DISPOSALS, {
    data: { ...sold, quantity: 5 },
  });
  expect(tooMany.status()).toBe(409);
  expect((await tooMany.json()).fields).toEqual({
    quantity: "You own 4 copies, so you can’t sell 5.",
  });

  const added = await request.post(DISPOSALS, { data: sold });
  expect(added.status()).toBe(201);
  expect(added.headers()["cache-control"]).toBe("private, no-store");
  const sale = await added.json();
  expect(sale).toEqual({
    ...sold,
    id: sale.id,
    copies: [
      { purchaseId: first, quantity: 2 },
      { purchaseId: second, quantity: 1 },
    ],
    realizedProfitCents: 900,
    copiesWithoutCost: 0,
  });
  const address = `${DISPOSALS}/${sale.id}`;
  expect(await (await request.get(address)).json()).toEqual(sale);
  for (const [query, disposals] of [
    ["", [sale]],
    [`?printingId=${printingId}`, [sale]],
    ["?printingId=mira-regular", []],
  ] as const) {
    const list = await request.get(DISPOSALS + query);
    expect(await list.json()).toEqual({ disposals });
  }

  const changed = await request.put(address, {
    data: { ...sold, firstPurchaseId: second },
  });
  expect(await changed.json()).toMatchObject({ realizedProfitCents: 600 });
  const early = await request.put(address, {
    data: { ...sold, soldOn: "2026-03-01" },
  });
  expect(early.status()).toBe(409);
  expect(Object.keys((await early.json()).fields)).toEqual(["soldOn"]);

  const statuses = {
    wrong: await request.post(DISPOSALS, { data: { ...sold, priceCents: -1 } }),
    unknownCard: await request.post(DISPOSALS, {
      data: { ...sold, printingId: "nothing" },
    }),
    someoneElses: await request.get(`${DISPOSALS}/tobin-sold`),
    changeSomeoneElses: await request.put(`${DISPOSALS}/tobin-sold`, {
      data: sold,
    }),
    deleteSomeoneElses: await request.delete(`${DISPOSALS}/tobin-sold`),
    purchaseWithSale: await request.delete(`${PURCHASES}/${first}`),
    deleted: await request.delete(address),
    deletedAgain: await request.delete(address),
    purchaseWithoutSale: await request.delete(`${PURCHASES}/${first}`),
  };
  expect(
    Object.fromEntries(
      Object.entries(statuses).map(([name, value]) => [name, value.status()]),
    ),
  ).toEqual({
    wrong: 400,
    unknownCard: 404,
    someoneElses: 404,
    changeSomeoneElses: 404,
    deleteSomeoneElses: 404,
    purchaseWithSale: 409,
    deleted: 204,
    deletedAgain: 404,
    purchaseWithoutSale: 204,
  });
});
