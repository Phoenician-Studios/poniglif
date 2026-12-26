import type { Message, MessageBatch } from "@cloudflare/workers-types";
import {
  type Database,
  card,
  cardSet,
  jobRun,
  marketSale,
  printing,
  providerUsage,
  referencePrice,
  salesCheck,
  unmatchedSale,
} from "@poniglif/db";
import { openEmptyDatabase } from "@poniglif/db/testing";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { createHandler } from "../handler";
import type { JobMessage, JobsEnv } from "../job";
import { JOBS, SCHEDULE } from "../jobs";

// Each test runs whole days against a database, which is slow on a busy machine.
vi.setConfig({ testTimeout: 30_000 });

let db: Database;
let close: () => Promise<void>;

const NUMBERS = Array.from({ length: 7 }, (_, i) => `TS01-00${i + 1}`);

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values({ code: "TS01", name: "Lantern Sea" });
  await db.insert(card).values(
    NUMBERS.map((number) => ({
      number,
      name: "Tobin Reed",
      type: "event" as const,
      colors: ["red" as const],
      traits: [],
    })),
  );
  await db.insert(printing).values(
    [
      ...NUMBERS.map((number) => ({
        id: number,
        cardNumber: number,
        variant: "Regular",
        provider: "tcgpriceapi",
      })),
      {
        id: "alternate",
        cardNumber: "TS01-001",
        variant: "Alternate Art",
        provider: "tcgpriceapi",
      },
      {
        id: "made-up",
        cardNumber: "TS01-007",
        variant: "Regular",
        provider: "sample",
      },
    ].map((row) => ({
      ...row,
      setCode: "TS01",
      rarity: "C",
      language: "en",
      providerId: row.id,
    })),
  );
}, 60_000);

afterAll(async () => {
  await close?.();
});

/** How many sales the made-up CompsAPI puts on a page. */
let pageSize: number;

/** What the made-up CompsAPI has sold, or the status it fails with. */
type Answer = ReturnType<typeof sold>[] | number;
let answerFor: (cardNumber: string) => Answer;
let pricesStatus: number;
let beforeAnswer: () => Promise<void>;

const asked = vi.fn<(cardNumber: string) => void>();

const isSales = (url: URL) => url.hostname === "api.compsapi.com";

const provider: typeof fetch = async (input, options) => {
  const url = new URL(String(input));
  if (!isSales(url)) {
    const { card_ids } = JSON.parse(String(options?.body)) as {
      card_ids: string[];
    };
    return Response.json(
      {
        cards: card_ids.map((card_id) => ({
          card_id,
          skus: [{ market_price: card_id === "alternate" ? 200 : 10 }],
        })),
      },
      { status: pricesStatus },
    );
  }
  const number = /[A-Z0-9]+-\d+/.exec(url.searchParams.get("q")!)![0];
  asked(number);
  await beforeAnswer();
  const answer = answerFor(number);
  if (typeof answer === "number") return new Response(null, { status: answer });

  const [start, end, page] = ["start", "end", "page"].map((name) =>
    url.searchParams.get(name)!,
  );
  const items = answer
    .filter(({ last_sold }) => {
      const day = last_sold.slice(0, 10);
      return day >= start! && day <= end!;
    })
    .sort((a, b) => b.last_sold.localeCompare(a.last_sold));
  const last = Number(page) * pageSize;
  return Response.json({
    next_page: items.length > last,
    items: items.slice(last - pageSize, last),
  });
};

const sold = (
  item_id: string,
  title: string,
  price = 10,
  day = "2026-12-20",
) => ({ item_id, title, price, last_sold: `${day}T12:00:00Z` });

beforeEach(async () => {
  await db.batch([
    db.delete(marketSale),
    db.delete(unmatchedSale),
    db.delete(salesCheck),
    db.delete(referencePrice),
    db.delete(providerUsage),
    db.delete(jobRun),
  ]);
  vi.useFakeTimers({ now: new Date("2026-12-24T06:15:00Z"), toFake: ["Date"] });
  vi.stubGlobal("fetch", provider);
  vi.spyOn(console, "error").mockImplementation(() => {});
  asked.mockReset();
  answerFor = (number) => [sold(number, `Tobin Reed ${number}`)];
  pageSize = 240;
  pricesStatus = 200;
  beforeAnswer = async () => {};
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const REAL = {
  SALES_SOURCE: "compsapi",
  COMPSAPI_KEY: "only-for-this-test",
  COMPSAPI_PLAN: "growth",
  TCGPRICEAPI_KEY: "only-for-this-test",
  TCGPRICEAPI_PLAN: "starter",
};

/** Runs a day's schedule and everything it puts in the queue. */
const runDay = async (settings: object = REAL) => {
  const queue: { body: JobMessage; attempts: number }[] = [];
  const env = {
    ...settings,
    DB: db.$client,
    JOBS: {
      sendBatch: async (messages: { body: JobMessage }[]) => {
        queue.push(...messages.map(({ body }) => ({ body, attempts: 1 })));
      },
    },
  } as unknown as JobsEnv;
  const handler = createHandler({
    jobs: JOBS,
    schedule: SCHEDULE,
    writeEntry: () => {},
  });

  queue.push({ body: { job: "daily-sales" }, attempts: 1 });
  for (let next = queue.shift(); next; next = queue.shift()) {
    const { body, attempts } = next;
    const message = {
      body: JSON.parse(JSON.stringify(body)),
      attempts,
      ack: () => {},
      retry: () => {
        if (attempts <= 8) queue.push({ body, attempts: attempts + 1 });
      },
    } as unknown as Message<JobMessage>;
    await handler.queue(
      { messages: [message] } as unknown as MessageBatch<JobMessage>,
      env,
    );
  }
  const runs = await db.select().from(jobRun);
  return runs.at(-1)!;
};

const listSales = () => db.select().from(marketSale);
const listChecks = () => db.select().from(salesCheck);
const countUsed = async () =>
  Object.fromEntries(
    (await db.select().from(providerUsage)).map((row) => [
      row.provider,
      row.requests,
    ]),
  );

describe("the daily sales", () => {
  it("are gathered for every card, and matched to one printing", async () => {
    answerFor = (number) =>
      number === "TS01-001"
        ? [
            sold("1", "Tobin Reed TS01-001", 11),
            sold("2", "Tobin Reed TS01-001 Alt Art", 190),
            // The regular card under another name.
            sold("3", "Tobin Reed TS01-001 Alt Art", 10),
            sold("4", "Tobin Reed TS01-001 PSA 10", 200),
            sold("5", "Tobin Reed TS01-001 Japanese", 10),
            sold("6", "Tobin Reed TS01-001 playset x4", 40),
          ]
        : [];

    expect(await runDay()).toMatchObject({
      status: "succeeded",
      details: { day: "2026-12-24", cards: 7, added: 2, setAside: 1 },
    });

    expect(
      (await listSales()).map((sale) => [sale.printingId, sale.priceCents]),
    ).toEqual([
      ["TS01-001", 1100],
      ["alternate", 19000],
    ]);
    expect(await db.select().from(unmatchedSale)).toMatchObject([
      { providerId: "3@2026-12-20", reason: "price-differs" },
    ]);
    expect(await countUsed()).toEqual({ compsapi: 7, tcgpriceapi: 2 });
  });

  it("aren't added twice when the job runs again", async () => {
    await runDay();
    const before = await listSales();
    expect(before).toHaveLength(7);

    // The same day, and the next week with the same sales still listed.
    await runDay();
    vi.setSystemTime(new Date("2026-12-31T06:15:00Z"));
    answerFor = (number) => [
      sold(number, `Tobin Reed ${number}`),
      sold(`${number}-new`, `Tobin Reed ${number}`, 10, "2026-12-30"),
    ];
    expect(await runDay()).toMatchObject({ details: { cards: 7, added: 7 } });
    expect(await listSales()).toHaveLength(14);
    expect(await listSales()).toEqual(expect.arrayContaining(before));
  });

  it("use the made-up source for made-up cards only", async () => {
    vi.stubGlobal("fetch", () => {
      throw new Error("The made-up source asked a real provider.");
    });

    expect(await runDay({ SALES_SOURCE: "sample" })).toMatchObject({
      status: "succeeded",
      details: { cards: 1 },
    });

    const sales = await listSales();
    expect(sales.length).toBeGreaterThan(10);
    expect(new Set(sales.map((sale) => sale.provider))).toEqual(
      new Set(["sample"]),
    );
  });
});

describe("a card with more sales than one check reads", () => {
  const days = (count: number) =>
    Array.from({ length: count }, (_, i) =>
      sold(
        `${i}`,
        "Tobin Reed TS01-002",
        10,
        new Date(Date.UTC(2026, 11, 24 - i)).toISOString().slice(0, 10),
      ),
    );

  it("is finished by the next checks, newest sales first", async () => {
    // A check reads five pages, so 20 of these 45 sales.
    pageSize = 4;
    answerFor = (number) => (number === "TS01-002" ? days(45) : []);

    await runDay();
    const first = await listSales();
    expect(first).toHaveLength(20);
    expect(first.map(({ soldOn }) => soldOn).sort()[0]).toBe("2026-12-05");

    for (const day of ["2026-12-31", "2027-01-07"]) {
      vi.setSystemTime(new Date(`${day}T06:15:00Z`));
      await runDay();
    }
    expect(await listSales()).toHaveLength(45);
    expect(
      (await listChecks()).filter(({ missingFrom }) => missingFrom),
    ).toEqual([]);
  });

  it("is finished later when the day's requests run out", async () => {
    pageSize = 4;
    answerFor = (number) =>
      number === "TS01-001"
        ? days(10).map((sale) => ({ ...sale, title: "Tobin Reed TS01-001" }))
        : [];
    await db
      .insert(providerUsage)
      .values({ provider: "compsapi", month: "2026-12", requests: 92 });

    // One request is left for each day of the month.
    await runDay({ ...REAL, COMPSAPI_PLAN: "free" });
    expect(await listSales()).toHaveLength(4);
    expect(await listChecks()).toMatchObject([
      { missingFrom: "2026-08-11", missingTo: "2026-12-21" },
    ]);

    vi.setSystemTime(new Date("2026-12-31T06:15:00Z"));
    await runDay();
    expect(await listSales()).toHaveLength(10);
  });
});

describe("when something goes wrong", () => {
  it("changes nothing while the provider is down, and says so", async () => {
    answerFor = () => 503;

    expect(await runDay()).toMatchObject({
      status: "failed",
      errorType: "ProviderError",
    });

    expect(await listSales()).toEqual([]);
    expect(await listChecks()).toEqual([]);
  });

  it("keeps what it has when the provider fails partway", async () => {
    answerFor = (number) =>
      asked.mock.calls.length > 6
        ? 503
        : [sold(number, `Tobin Reed ${number}`)];

    expect(await runDay()).toMatchObject({ status: "failed" });
    expect(await listSales()).toHaveLength(6);

    // The next run picks up the one that's missing.
    answerFor = (number) => [sold(number, `Tobin Reed ${number}`)];
    expect(await runDay()).toMatchObject({
      status: "succeeded",
      details: { cards: 1 },
    });
    expect(await listSales()).toHaveLength(7);
  });

  it("tries one bad card again at the end, without stopping the rest", async () => {
    let failures = 1;
    answerFor = (number) =>
      number === "TS01-002" && failures-- > 0
        ? 500
        : [sold(number, `Tobin Reed ${number}`)];

    expect(await runDay()).toMatchObject({ status: "succeeded" });
    expect(await listSales()).toHaveLength(7);
  });

  it("waits at the provider's limit without losing its place", async () => {
    let limited = 0;
    answerFor = (number) =>
      asked.mock.calls.length === 3 && limited++ === 0
        ? 429
        : [sold(number, `Tobin Reed ${number}`)];

    expect(await runDay()).toMatchObject({ status: "succeeded" });
    expect(asked).toHaveBeenCalledTimes(8);
    expect(await listSales()).toHaveLength(7);
  });

  it("goes on without new reference prices, and says so", async () => {
    pricesStatus = 500;

    expect(await runDay()).toMatchObject({
      status: "failed",
      errorType: "IncompleteError",
      details: { cards: 7 },
    });
    // The card with two versions needs a reference price.
    expect(await listSales()).toHaveLength(6);

    pricesStatus = 200;
    vi.setSystemTime(new Date("2026-12-31T06:15:00Z"));
    answerFor = () => [];
    expect(await runDay()).toMatchObject({ details: { added: 1 } });
  });

  it("says which setting is missing, not what it holds", async () => {
    const error = vi.mocked(console.error);

    expect(
      await runDay({ ...REAL, COMPSAPI_PLAN: "secret", TCGPRICEAPI_KEY: "" }),
    ).toMatchObject({ status: "failed", errorType: "SettingsError" });

    const [logged] = error.mock.calls[0]!;
    expect(String(logged)).toContain("COMPSAPI_PLAN, TCGPRICEAPI_KEY");
    expect(String(logged)).not.toContain("secret");
  });
});

describe("the budget", () => {
  const useUp = async (requests: number, provider = "compsapi") => {
    await db
      .insert(providerUsage)
      .values({ provider, month: "2026-12", requests });
  };

  it("spreads the month's requests over the days left", async () => {
    // 16 requests are left for the 8 days from December 24.
    await useUp(84);
    expect(await runDay({ ...REAL, COMPSAPI_PLAN: "free" })).toMatchObject({
      status: "succeeded",
      details: { cards: 2 },
    });
    expect(await countUsed()).toMatchObject({ compsapi: 86 });
  });

  it("asks nothing more once the month's limit is reached", async () => {
    await useUp(25_000);
    expect(await runDay()).toMatchObject({
      status: "failed",
      errorType: "BudgetError",
    });
    expect(asked).not.toHaveBeenCalled();
    expect(await countUsed()).toEqual({ compsapi: 25_000 });
  });

  it("stops partway if something else uses up the month", async () => {
    vi.setSystemTime(new Date("2026-12-31T06:15:00Z"));
    await useUp(24_990);
    beforeAnswer = async () => {
      if (asked.mock.calls.length < 3) return;
      await db.update(providerUsage).set({ requests: 25_000 });
    };

    expect(await runDay()).toMatchObject({
      status: "failed",
      errorType: "BudgetError",
      details: { cards: 3 },
    });
    expect(asked).toHaveBeenCalledTimes(3);
    expect(await listSales()).toHaveLength(3);
  });
});
