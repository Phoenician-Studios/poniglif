import { expect, test } from "@playwright/test";

test("the API reports that the app is up", async ({ request }) => {
  const response = await request.get("/api/v1/health");

  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ status: "ok" });
});

test("the API lists every printing of a card number", async ({ request }) => {
  const response = await request.get("/api/v1/printings?q=ts01-002");

  expect(response.status()).toBe(200);
  const { printings, ...rest } = await response.json();
  expect(rest).toEqual({ total: 4, page: 1, pageSize: 60 });
  expect(printings.map(({ variant }: { variant: string }) => variant)).toEqual([
    "Regular",
    "Alternate Art",
    "Parallel",
    "Reprint",
  ]);
  expect(printings[0]).toEqual({
    id: "tobin-regular",
    cardNumber: "TS01-002",
    name: "Tobin Reed",
    setCode: "TS01",
    setName: "Sample Set: Lantern Sea",
    rarity: "SR",
    variant: "Regular",
    imageUrl: "/sample-cards/tobin-regular.svg",
  });
});

test("the API says so when a search finds nothing", async ({ request }) => {
  const response = await request.get("/api/v1/printings?q=zzz");

  expect(response.status()).toBe(200);
  expect(await response.json()).toMatchObject({ printings: [], total: 0 });
});

test("the API refuses a page that isn't a page number", async ({ request }) => {
  for (const page of ["0", "-1", "1.5", "abc", ""]) {
    const response = await request.get(`/api/v1/printings?page=${page}`);
    expect(response.status(), `page=${page}`).toBe(400);
  }
});

test("the API gives a printing's price and sales", async ({ request }) => {
  const response = await request.get("/api/v1/printings/tobin-regular");

  expect(response.status()).toBe(200);
  const { printing, price, sales, history, otherPrintings } =
    await response.json();
  expect(printing.name).toBe("Tobin Reed");
  expect(price).toMatchObject({
    priceCents: 1200,
    isLowData: false,
    saleCount: 3,
    isCurrent: true,
  });
  expect(sales).toHaveLength(5);
  expect(sales[0]).toMatchObject({ priceCents: 4000, isLeftOut: true });
  expect(history).toHaveLength(91);
  expect(otherPrintings).toHaveLength(3);
});

test("the API says so when there is no such printing", async ({ request }) => {
  const response = await request.get("/api/v1/printings/nothing");
  expect(response.status()).toBe(404);
});
