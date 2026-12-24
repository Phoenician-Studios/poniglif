import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const PREVIEW = "/api/v1/imports/preview";
const IMPORTS = "/api/v1/imports";
const fingerprint = "0".repeat(64);
const purchase = {
  printingId: "barnaby-regular",
  quantity: 4,
  costCents: null,
  purchasedOn: "2026-06-19",
};

test("the imports API needs a signed-in collector", async ({ request }) => {
  for (const path of [PREVIEW, IMPORTS]) {
    const response = await request.post(path, { data: {} });
    expect(response.status()).toBe(401);
  }
});

test("a file's rows through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;
  const saved = async () =>
    (await (await request.get("/api/v1/purchases")).json()).purchases;

  const rows = [
    { row: 2, cardNumber: "TS02-001", name: "Barnaby" },
    { row: 3, cardNumber: "TS1-2" },
  ];
  const preview = await request.post(PREVIEW, { data: { fingerprint, rows } });
  expect(preview.status()).toBe(200);
  expect(await preview.json()).toMatchObject({
    importedAt: null,
    rows: [
      { row: 2, printingId: "barnaby-regular" },
      { row: 3, reason: "No card has this number. Did you mean TS01-002?" },
    ],
    printings: [{ id: "barnaby-regular", name: "Old Barnaby" }],
  });
  expect(await saved()).toEqual([]);

  const send = (data: object) =>
    request.post(IMPORTS, {
      data: { fingerprint, purchases: [purchase], ...data },
    });
  const unknownCard = { ...purchase, printingId: "nothing" };
  expect((await send({ purchases: [purchase, unknownCard] })).status()).toBe(
    404,
  );
  expect((await send({ purchases: [] })).status()).toBe(400);
  expect(await saved()).toEqual([]);

  const added = await send({});
  expect(added.status()).toBe(201);
  const { purchaseIds } = await added.json();
  expect(await saved()).toMatchObject([
    { ...purchase, id: purchaseIds[0], remainingQuantity: 4 },
  ]);

  const second = await send({});
  expect(second.status()).toBe(409);
  const { importedAt } = await second.json();
  const again = await request.post(PREVIEW, { data: { fingerprint, rows } });
  expect(await again.json()).toMatchObject({ importedAt });
  expect(await saved()).toHaveLength(1);

  // Importing again takes the date of the import the collector knows about, so
  // sending the same request twice still saves the rows only once.
  const repeat = { knownImportAt: importedAt };
  expect((await send(repeat)).status()).toBe(201);
  expect((await send(repeat)).status()).toBe(409);
  expect(await saved()).toHaveLength(2);
});
