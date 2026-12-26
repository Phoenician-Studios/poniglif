import { expect, test } from "@playwright/test";
import { signUp } from "./collector";

const DECKS = "/api/v1/decks";
const OWNED = "/api/v1/collection/cards";

test("what a collector owns needs a signed-in collector", async ({
  request,
}) => {
  for (const address of [
    `${DECKS}/sample-deck/missing-cards`,
    `${OWNED}?number=TS01-002`,
    "/api/v1/cards?owned=true",
  ]) {
    expect((await request.get(address)).status(), address).toBe(401);
  }
});

test("a deck's missing cards through the API", async ({ page }) => {
  await signUp(page);
  const { request } = page;
  const bought = await request.post("/api/v1/purchases", {
    data: {
      printingId: "tobin-parallel",
      quantity: 1,
      costCents: null,
      purchasedOn: "2026-10-01",
      condition: "near_mint",
    },
  });
  expect(bought.status()).toBe(201);

  // The regular printing is the cheapest, whichever one is owned.
  const stock = await request.get(`${OWNED}?number=TS01-002,TS03-003,TS01-002`);
  expect(stock.headers()["cache-control"]).toBe("private, no-store");
  expect(await stock.json()).toEqual({
    cards: [
      { number: "TS01-002", owned: 1, priceCents: 1200 },
      { number: "TS03-003", owned: 0, priceCents: null },
    ],
  });
  for (const query of [
    "",
    "?number=,",
    `?number=${Array.from({ length: 101 }, (_, i) => i).join(",")}`,
  ]) {
    expect((await request.get(OWNED + query)).status()).toBe(400);
  }

  const mine = await (await request.get("/api/v1/cards?owned=true")).json();
  expect(mine).toMatchObject({ total: 1, cards: [{ number: "TS01-002" }] });
  expect((await request.get("/api/v1/cards?owned=yes")).status()).toBe(400);

  const made = await request.post(DECKS, {
    data: {
      name: "Red rush",
      leaderNumber: "TS01-001",
      cards: [
        { number: "TS01-002", quantity: 4 },
        { number: "TS03-003", quantity: 2 },
      ],
    },
  });
  const { id } = await made.json();
  const missing = await request.get(`${DECKS}/${id}/missing-cards`);
  expect(await missing.json()).toEqual({
    needed: 7,
    owned: 1,
    missing: 6,
    costCents: 3800,
    unpriced: 2,
    cards: [
      {
        number: "TS01-002",
        name: "Tobin Reed",
        needed: 4,
        owned: 1,
        missing: 3,
        priceCents: 1200,
        costCents: 3600,
      },
      expect.objectContaining({ number: "TS01-001", costCents: 200 }),
      expect.objectContaining({ number: "TS03-003", costCents: null }),
    ],
  });
  expect(
    (await request.get(`${DECKS}/sample-deck/missing-cards`)).status(),
  ).toBe(404);
});
