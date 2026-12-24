import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Database,
  cardSet,
  card,
  collectionOf,
  disposal,
  printing,
  purchase,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const printingId = "printing-1";
const bought = {
  printingId,
  quantity: 3,
  costCents: 500,
  purchasedOn: "2026-10-01",
};

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(user).values([
    { id: "ana", name: "", email: "ana@example.com" },
    { id: "ben", name: "", email: "ben@example.com" },
  ]);
  await db.insert(cardSet).values({ code: "TS01", name: "Test set" });
  await db.insert(card).values({
    number: "TS01-001",
    name: "Test card",
    type: "event",
    colors: ["red"],
    traits: [],
  });
  await db.insert(printing).values({
    id: printingId,
    cardNumber: "TS01-001",
    setCode: "TS01",
    rarity: "C",
    variant: "Regular",
    language: "en",
    provider: "test",
    providerId: "1",
  });
}, 60_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await db.delete(disposal);
  await db.delete(purchase);
});

describe("a collector's own collection", () => {
  it("can be added to, read, changed and deleted from", async () => {
    const ana = collectionOf(db, "ana");
    const { id } = await ana.addPurchase(bought);

    expect(await ana.countCards()).toBe(3);
    expect(await ana.listPurchases()).toMatchObject([
      { ...bought, id, userId: "ana", remainingQuantity: 3 },
    ]);
    expect(await ana.changePurchase(id, { costCents: 700 })).toMatchObject({
      costCents: 700,
      purchasedOn: "2026-10-01",
    });
    expect(await ana.deletePurchase(id)).toBe(true);
    expect(await ana.countCards()).toBe(0);
  });
});

describe("someone else's collection", () => {
  it("can't be read", async () => {
    const { id } = await collectionOf(db, "ana").addPurchase(bought);
    await db.insert(disposal).values({
      userId: "ana",
      printingId,
      quantity: 1,
      priceCents: 900,
      soldOn: "2026-10-02",
    });
    const ben = collectionOf(db, "ben");

    expect(await ben.countCards()).toBe(0);
    expect(await ben.listPurchases()).toEqual([]);
    expect(await ben.listDisposals()).toEqual([]);
    expect(await ben.findPurchase(id)).toBeUndefined();
  });

  it("can't be changed or deleted from", async () => {
    const ana = collectionOf(db, "ana");
    const before = await ana.addPurchase(bought);
    const ben = collectionOf(db, "ben");

    expect(
      await ben.changePurchase(before.id, { costCents: 1 }),
    ).toBeUndefined();
    expect(await ben.deletePurchase(before.id)).toBe(false);
    expect(await ana.findPurchase(before.id)).toEqual(before);
  });

  it("can't be added to by sending another collector's id", async () => {
    const sentByBen = { ...bought, userId: "ana" };
    const ben = collectionOf(db, "ben");
    const { id } = await ben.addPurchase(sentByBen);
    await ben.changePurchase(id, { ...sentByBen, costCents: 1 });

    expect(await ben.findPurchase(id)).toMatchObject({ userId: "ben" });
    expect(await collectionOf(db, "ana").listPurchases()).toEqual([]);
  });

  it("can't be reached without saying whose it is", () => {
    expect(() => collectionOf(db, "")).toThrow();
  });
});
