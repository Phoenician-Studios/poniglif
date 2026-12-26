import { type MatchableCard, matchSale } from "@poniglif/core";
import { describe, expect, it, vi } from "vitest";
import {
  COMPSAPI_PLANS,
  MONTHLY_BUDGET_CENTS,
  ProviderError,
  TCGPRICEAPI_PLANS,
  createAskProvider,
  createCompsApiSales,
  createSamplePrices,
  createSampleSales,
  createTcgPriceApiPrices,
} from "./index";

const answering = (answer: unknown) => {
  const send = vi.fn<typeof fetch>(async () => Response.json(answer));
  const ask = createAskProvider({
    provider: "example",
    baseUrl: "https://provider.test",
    apiKey: "only-for-this-test",
    fetch: send,
  });
  return { send, ask };
};

const card: MatchableCard = {
  number: "TS01-002",
  name: "Tobin Reed",
  printings: [
    {
      id: "tobin-regular",
      variant: "Regular",
      setCode: "TS01",
      setName: "Lantern Sea",
      referenceCents: 1_200,
    },
    {
      id: "tobin-alternate",
      variant: "Alternate Art",
      setCode: "TS01",
      setName: "Lantern Sea",
      referenceCents: 24_500,
    },
  ],
};

const search = { card, since: "2026-12-20", until: "2026-12-24", page: 1 };

describe("CompsAPI's sales", () => {
  const item = {
    item_id: "123",
    title: "Tobin Reed TS01-002",
    last_sold: "2026-12-22T23:59:00Z",
    price: 12.35,
    units_sold: null,
    shipping_cost: 1.07,
    card: { graded: false, language: "en", flags: [] },
  };
  const list = (...items: object[]) => {
    const { ask, send } = answering({ ok: true, next_page: true, items });
    return { send, page: createCompsApiSales(ask).listSales(search) };
  };

  it("are asked for by card number and day", async () => {
    const { page, send } = list(item);
    await page;

    const query = new URL(String(send.mock.calls[0]![0])).searchParams;
    expect(query.get("q")).toMatch(/^one piece TS01-002 -\(psa,/);
    expect(Object.fromEntries(query)).toMatchObject({
      start: "2026-12-20",
      end: "2026-12-24",
      page: "1",
      exclude: "junk",
    });
  });

  it("are read in whole cents, with shipping kept apart", async () => {
    expect(await list(item).page).toEqual({
      hasMore: true,
      sales: [
        {
          id: "123@2026-12-22",
          title: "Tobin Reed TS01-002",
          priceCents: 1235,
          shippingCents: 107,
          soldOn: "2026-12-22",
          isGraded: false,
          language: "en",
          isLot: false,
        },
      ],
    });
  });

  it("have a new id when a listing sells again on another day", async () => {
    const again = { ...item, last_sold: "2026-12-24T01:00:00Z" };
    const { sales } = await list(item, again).page;
    expect(sales.map(({ id }) => id)).toEqual([
      "123@2026-12-22",
      "123@2026-12-24",
    ]);
  });

  it("leave out what has no title, no price or another day", async () => {
    const { sales } = await list(
      { ...item, title: null },
      { ...item, price: null },
      { ...item, last_sold: "2026-12-19T12:00:00Z" },
    ).page;
    expect(sales).toEqual([]);
  });

  it("fail when the answer isn't what we expect", async () => {
    await expect(list({ ...item, price: "12" }).page).rejects.toThrow(
      ProviderError,
    );
  });
});

describe("TCGPriceAPI's prices", () => {
  it("are read by printing, with null for the ones it doesn't have", async () => {
    const { ask, send } = answering({
      cards: [
        { card_id: "a", skus: [{ market_price: 1.1 }] },
        { card_id: "b", skus: [{ market_price: null }, { market_price: 0 }] },
      ],
      not_found: ["c"],
    });

    const prices = await createTcgPriceApiPrices(ask, 20).listPrices([
      "a",
      "b",
      "c",
    ]);

    expect([...prices]).toEqual([
      ["a", 110],
      ["b", null],
      ["c", null],
    ]);
    expect(JSON.parse(String(send.mock.calls[0]![1]?.body))).toMatchObject({
      card_ids: ["a", "b", "c"],
      condition: "Near Mint",
      language: "English",
    });
  });
});

describe("the made-up sales", () => {
  const listDays = async (since: string) =>
    (await createSampleSales().listSales({ ...search, since })).sales;

  it("are the same each time a day is asked for", async () => {
    const long = await listDays("2026-11-01");
    const short = await listDays("2026-12-20");
    expect(short.length).toBeGreaterThan(0);
    expect(long.slice(0, short.length)).toEqual(short);
    expect(new Set(long.map(({ id }) => id)).size).toBe(long.length);
  });

  it("hold every kind of sale we have to tell apart", async () => {
    const outcomes = (await listDays("2026-09-01")).map((sale) => {
      const match = matchSale(sale, card);
      return match.outcome === "matched" ? match.printingId : match.reason;
    });
    expect(new Set(outcomes)).toEqual(
      new Set([
        "tobin-regular",
        "tobin-alternate",
        "graded",
        "not-english",
        "lot",
        "price-differs",
      ]),
    );
  });

  it("have a price for any made-up printing", async () => {
    const prices = await createSamplePrices().listPrices([
      "tobin-regular",
      "a new one",
    ]);
    expect(prices.get("tobin-regular")).toBe(1_200);
    expect(prices.get("a new one")).toBeGreaterThan(0);
  });
});

describe("the plans", () => {
  it("never cost more than the budget together", () => {
    const highest = (plans: Record<string, { monthlyCents: number }>) =>
      Math.max(...Object.values(plans).map(({ monthlyCents }) => monthlyCents));
    expect(
      highest(COMPSAPI_PLANS) + highest(TCGPRICEAPI_PLANS),
    ).toBeLessThanOrEqual(MONTHLY_BUDGET_CENTS);
  });
});
