import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type Database,
  card,
  cardSet,
  findPrinting,
  listMarketSales,
  listPrintingsOfCard,
  marketSale,
  printing,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const printingRow = (id: string, cardNumber: string, variant: string) => ({
  id,
  cardNumber,
  variant,
  setCode: "TS01",
  rarity: "SR",
  language: "en",
  provider: "test",
  providerId: id,
});

const saleRow = (printingId: string, soldOn: string) => ({
  id: `${printingId} ${soldOn}`,
  printingId,
  soldOn,
  priceCents: 1000,
  title: "A sale",
  provider: "test",
  providerId: `${printingId} ${soldOn}`,
});

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values({ code: "TS01", name: "Lantern Sea" });
  await db.insert(card).values(
    ["TS01-001", "TS01-002"].map((number) => ({
      number,
      name: "Tobin Reed",
      type: "character" as const,
      colors: ["Red"],
      traits: [],
    })),
  );
  await db
    .insert(printing)
    .values([
      printingRow("parallel", "TS01-001", "Parallel"),
      printingRow("regular", "TS01-001", "Regular"),
      printingRow("other-card", "TS01-002", "Regular"),
    ]);
  await db
    .insert(marketSale)
    .values([
      saleRow("regular", "2026-12-20"),
      saleRow("regular", "2026-12-25"),
      saleRow("regular", "2026-08-26"),
      saleRow("regular", "2026-08-25"),
      saleRow("parallel", "2026-05-31"),
      saleRow("parallel", "2026-05-01"),
      saleRow("parallel", "2026-04-30"),
      saleRow("other-card", "2026-12-20"),
    ]);
}, 60_000);

afterAll(async () => {
  await close?.();
});

describe("a card's printings", () => {
  it("finds one by its id", async () => {
    expect(await findPrinting(db, "parallel")).toEqual({
      id: "parallel",
      cardNumber: "TS01-001",
      name: "Tobin Reed",
      setCode: "TS01",
      setName: "Lantern Sea",
      rarity: "SR",
      variant: "Parallel",
      imageUrl: null,
    });
    expect(await findPrinting(db, "nothing")).toBeUndefined();
  });

  it("lists every version, the regular one first", async () => {
    const printings = await listPrintingsOfCard(db, "TS01-001");
    expect(printings.map(({ id }) => id)).toEqual(["regular", "parallel"]);
  });
});

describe("a card's market sales", () => {
  it("gets each printing's sales in the days asked for, or else its last ones", async () => {
    const sales = await listMarketSales(db, {
      cardNumber: "TS01-001",
      today: "2026-12-24",
      days: 120,
      daysBeforeLast: 30,
    });

    expect(sales.map(({ id }) => id)).toEqual([
      "regular 2026-12-20",
      "regular 2026-08-26",
      "parallel 2026-05-31",
      "parallel 2026-05-01",
    ]);
  });
});
