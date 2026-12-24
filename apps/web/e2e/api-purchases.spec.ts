import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const PURCHASES = "/api/v1/purchases";

const bought = {
  printingId: "tobin-regular",
  quantity: 2,
  costCents: 800,
  purchasedOn: "2026-03-14",
};

test("the purchases API needs a signed-in collector", async ({ request }) => {
  for (const response of [
    await request.get(PURCHASES),
    await request.post(PURCHASES, { data: bought }),
    // It exists, in the sample data.
    await request.get(`${PURCHASES}/tobin-second`),
    await request.put(`${PURCHASES}/tobin-second`, { data: bought }),
    await request.delete(`${PURCHASES}/tobin-second`),
  ]) {
    expect(response.status()).toBe(401);
  }
});

test("a collector's purchases through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;

  const added = await request.post(PURCHASES, { data: bought });
  expect(added.status()).toBe(201);
  expect(added.headers()["cache-control"]).toBe("private, no-store");
  const purchase = await added.json();
  const expected = {
    ...bought,
    id: purchase.id,
    remainingQuantity: 2,
    condition: "near_mint",
  };
  expect(purchase).toEqual(expected);
  const address = `${PURCHASES}/${purchase.id}`;
  expect(await (await request.get(address)).json()).toEqual(expected);
  for (const [query, purchases] of [
    ["", [expected]],
    ["?printingId=tobin-regular", [expected]],
    ["?printingId=mira-regular", []],
  ] as const) {
    const list = await request.get(PURCHASES + query);
    expect(await list.json()).toEqual({ purchases });
  }

  const wrong = await request.put(address, {
    data: { ...bought, quantity: 0, costCents: -1, condition: "mint" },
  });
  expect(wrong.status()).toBe(400);
  expect(Object.keys((await wrong.json()).fields).sort()).toEqual([
    "condition",
    "costCents",
    "quantity",
  ]);
  const changed = await request.put(address, {
    data: { ...bought, costCents: null, condition: "damaged" },
  });
  expect(await changed.json()).toMatchObject({
    costCents: null,
    condition: "damaged",
  });

  const statuses = {
    notJson: await request.post(PURCHASES, { form: { quantity: 1 } }),
    unknownCard: await request.post(PURCHASES, {
      data: { ...bought, printingId: "nothing" },
    }),
    someoneElses: await request.get(`${PURCHASES}/tobin-second`),
    changeSomeoneElses: await request.put(`${PURCHASES}/tobin-second`, {
      data: { ...bought, condition: "near_mint" },
    }),
    deleteSomeoneElses: await request.delete(`${PURCHASES}/tobin-second`),
    deleted: await request.delete(address),
    deletedAgain: await request.delete(address),
  };
  expect(
    Object.fromEntries(
      Object.entries(statuses).map(([name, value]) => [name, value.status()]),
    ),
  ).toEqual({
    notJson: 415,
    unknownCard: 404,
    someoneElses: 404,
    changeSomeoneElses: 404,
    deleteSomeoneElses: 404,
    deleted: 204,
    deletedAgain: 404,
  });
});
