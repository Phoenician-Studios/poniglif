import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  type Database,
  card,
  cardSet,
  collectionOf,
  listRecentSalesOfCards,
  marketSale,
  printing,
  salesCheck,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const TODAY = "2026-12-24";

const printingRow = (id: string, cardNumber: string, hiddenAt?: Date) => ({
  id,
  cardNumber,
  hiddenAt,
  setCode: "TS01",
  rarity: "SR",
  variant: id,
  language: "en",
  provider: "test",
  providerId: id,
});

const buy = (collectorId: string, printingId: string, quantity: number) =>
  collectionOf(db, collectorId).addPurchase({
    printingId,
    quantity,
    costCents: null,
    purchasedOn: "2026-10-01",
    condition: "near_mint",
  });

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(user).values([
    { id: "ana", name: "", email: "ana@example.com" },
    { id: "ben", name: "", email: "ben@example.com" },
  ]);
  await db.insert(cardSet).values({ code: "TS01", name: "Lantern Sea" });
  await db.insert(card).values(
    ["TS01-001", "TS01-002", "TS01-003"].map((number) => ({
      number,
      name: `Card ${number}`,
      type: "character" as const,
      colors: ["Red"],
      traits: [],
    })),
  );
  await db
    .insert(printing)
    .values([
      printingRow("regular", "TS01-001"),
      printingRow("parallel", "TS01-001"),
      printingRow("gone", "TS01-001", new Date()),
      printingRow("second", "TS01-002"),
      printingRow("third", "TS01-003"),
    ]);

  await buy("ana", "regular", 3);
  await buy("ana", "parallel", 2);
  await buy("ana", "gone", 1);
  await buy("ana", "second", 1);
  await buy("ben", "third", 4);
  const sell = (printingId: string, quantity: number) =>
    collectionOf(db, "ana").addDisposal({
      printingId,
      quantity,
      priceCents: 100,
      feeCents: 0,
      soldOn: "2026-11-01",
    });
  await sell("regular", 1);
  await sell("second", 1);
}, 60_000);

afterAll(async () => {
  await close?.();
});

describe("a collector's copies of some cards", () => {
  const all = ["TS01-001", "TS01-002", "TS01-003", "TS09-999"];

  it("counts every printing, without the copies sold or anyone else's", async () => {
    const copiesOf = (id: string) => collectionOf(db, id).countCopiesOf(all);

    expect(await copiesOf("ana")).toEqual(new Map([["TS01-001", 5]]));
    expect(await copiesOf("ben")).toEqual(new Map([["TS01-003", 4]]));
    expect(await collectionOf(db, "ana").countCopiesOf([])).toEqual(new Map());
  });

  it("takes more card numbers than D1 allows values", async () => {
    const many = Array.from({ length: 150 }, (_, index) => `TS08-${index}`);
    const copies = await collectionOf(db, "ana").countCopiesOf([
      ...many,
      "TS01-001",
    ]);
    expect(copies.get("TS01-001")).toBe(5);
  });

  it("can be searched for a deck", async () => {
    const { cards, total } = await collectionOf(db, "ana").searchDeckCards();
    expect(cards.map(({ number }) => number)).toEqual(["TS01-001"]);
    expect(total).toBe(1);

    const others = await collectionOf(db, "ben").searchDeckCards({
      query: "TS01-001",
    });
    expect(others.total).toBe(0);
  });
});

describe("the sales behind some cards' Current Prices", () => {
  it("are from the last days, of printings that are still listed", async () => {
    const saleRow = (printingId: string, soldOn: string) => ({
      id: `${printingId} ${soldOn}`,
      printingId,
      soldOn,
      priceCents: 1000,
      title: "A sale",
      provider: "test",
      providerId: `${printingId} ${soldOn}`,
    });
    await db
      .insert(marketSale)
      .values([
        saleRow("regular", "2026-12-24"),
        saleRow("regular", "2026-11-24"),
        saleRow("regular", "2026-11-23"),
        saleRow("parallel", "2026-12-25"),
        saleRow("gone", "2026-12-20"),
        saleRow("second", "2026-11-23"),
        saleRow("second", "2026-12-24"),
        saleRow("third", "2026-12-20"),
      ]);
    // Sales of this card were last gathered the day before.
    await db
      .insert(salesCheck)
      .values({ cardNumber: "TS01-002", checkedOn: "2026-12-23" });

    const sales = await listRecentSalesOfCards(db, {
      cardNumbers: ["TS01-001", "TS01-002"],
      today: TODAY,
      days: 30,
    });
    expect(
      sales
        .map(({ cardNumber, printingId, soldOn, pricedOn }) =>
          [cardNumber, printingId, soldOn, pricedOn].join(" "),
        )
        .sort(),
    ).toEqual([
      "TS01-001 regular 2026-11-24 2026-12-24",
      "TS01-001 regular 2026-12-24 2026-12-24",
      "TS01-002 second 2026-11-23 2026-12-23",
    ]);
  });
});
