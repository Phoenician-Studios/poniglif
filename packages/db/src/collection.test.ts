import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Database,
  cardSet,
  card,
  collectionOf,
  disposal,
  importBatch,
  marketSale,
  printing,
  purchase,
  salesCheck,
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
  condition: "near_mint",
} as const;

const sell = async (
  firstPurchaseId: string,
  quantity: number,
  soldOn = "2026-10-20",
) => {
  const ana = collectionOf(db, "ana");
  const { printingId } = (await ana.findPurchase(firstPurchaseId))!;
  const { outcome } = await ana.addDisposal({
    printingId,
    quantity,
    priceCents: 1,
    feeCents: 0,
    soldOn,
    firstPurchaseId,
  });
  expect(outcome).toBe("saved");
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
  await db.insert(printing).values(
    [printingId, "printing-2"].map((id) => ({
      id,
      cardNumber: "TS01-001",
      setCode: "TS01",
      rarity: "C",
      variant: "Regular",
      language: "en",
      provider: "test",
      providerId: id,
    })),
  );
}, 60_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await db.delete(disposal);
  await db.delete(purchase);
  await db.delete(importBatch);
});

describe("a collector's own collection", () => {
  it("can be added to, read, changed and deleted from", async () => {
    const ana = collectionOf(db, "ana");
    const { id } = await ana.addPurchase(bought);

    expect(await ana.countCards()).toBe(3);
    expect(await ana.listPurchases()).toMatchObject([
      { ...bought, id, userId: "ana", remainingQuantity: 3 },
    ]);

    const changes = {
      quantity: 5,
      costCents: null,
      purchasedOn: "2026-09-30",
      condition: "damaged",
    } as const;
    expect(await ana.changePurchase(id, changes)).toMatchObject({
      outcome: "changed",
      purchase: { ...changes, id, remainingQuantity: 5 },
    });
    expect(await ana.countCards()).toBe(5);

    expect(await ana.deletePurchase(id)).toEqual({ outcome: "deleted" });
    expect(await ana.countCards()).toBe(0);
  });

  it("holds several purchases of one printing, newest first", async () => {
    const ana = collectionOf(db, "ana");
    const first = await ana.addPurchase(bought);
    const free = await ana.addPurchase({
      ...bought,
      quantity: 1,
      costCents: 0,
      purchasedOn: "2026-11-01",
    });
    await ana.addPurchase({ ...bought, printingId: "printing-2" });
    await sell(first.id, 1, "2026-10-25");
    await sell(first.id, 1, "2026-10-20");

    expect(await ana.listPurchasesOf(printingId)).toEqual([
      { ...free, firstSoldOn: null },
      { ...first, remainingQuantity: 1, firstSoldOn: "2026-10-20" },
    ]);
  });
});

describe("importing a file", () => {
  const file = {
    fingerprint: "file-1",
    unmatchedRows: 2,
    skippedRows: 3,
    purchases: [
      bought,
      { ...bought, printingId: "printing-2", quantity: 1, costCents: null },
      { ...bought, costCents: 0, condition: "damaged" as const },
    ],
    knownImportAt: null,
  };

  it("adds a purchase for each row, and gives their ids in the same order", async () => {
    const ana = collectionOf(db, "ana");
    const result = await ana.importPurchases(file);

    if (result.outcome !== "imported") throw new Error(result.outcome);
    const saved = await Promise.all(result.purchaseIds.map(ana.findPurchase));
    expect(saved).toMatchObject(
      file.purchases.map((row) => ({
        ...row,
        userId: "ana",
        remainingQuantity: row.quantity,
      })),
    );
    expect(await ana.listPurchases()).toHaveLength(3);
    expect(await db.select().from(importBatch)).toMatchObject([
      { userId: "ana", importedRows: 3, unmatchedRows: 2, skippedRows: 3 },
    ]);
  });

  it("saves the same file twice only when asked to", async () => {
    const ana = collectionOf(db, "ana");
    expect(await ana.findLastImport("file-1")).toBeUndefined();
    // Both at once, like a double press.
    const results = await Promise.all([
      ana.importPurchases(file),
      ana.importPurchases(file),
    ]);

    expect(results.map(({ outcome }) => outcome).sort()).toEqual([
      "imported",
      "imported-before",
    ]);
    expect(results).toContainEqual({
      outcome: "imported-before",
      importedAt: await ana.findLastImport("file-1"),
    });
    expect(await ana.listPurchases()).toHaveLength(3);

    const knownImportAt = (await ana.findLastImport("file-1"))!;
    const repeat = { ...file, knownImportAt };
    expect(await ana.importPurchases(repeat)).toMatchObject({
      outcome: "imported",
    });
    // The answer got lost, so the same request comes in once more.
    expect(await ana.importPurchases(repeat)).toMatchObject({
      outcome: "imported-before",
    });
    expect(await ana.listPurchases()).toHaveLength(6);
  });

  it("saves a new file even if the collector gives an earlier import", async () => {
    const ana = collectionOf(db, "ana");
    const knownImportAt = new Date("2026-01-01");
    expect(await ana.importPurchases({ ...file, knownImportAt })).toMatchObject(
      { outcome: "imported" },
    );
  });

  it("saves nothing when one row can't be saved", async () => {
    const ana = collectionOf(db, "ana");
    const purchases = [bought, { ...bought, printingId: "nothing" }];

    await expect(ana.importPurchases({ ...file, purchases })).rejects.toThrow();
    expect(await ana.listPurchases()).toEqual([]);
    expect(await ana.findLastImport("file-1")).toBeUndefined();
  });

  it("takes thousands of rows at once", async () => {
    const ana = collectionOf(db, "ana");
    const purchases = Array.from({ length: 2000 }, () => bought);

    await ana.importPurchases({ ...file, purchases });
    expect(await ana.countCards()).toBe(6000);
  });

  it("doesn't know about someone else's files", async () => {
    await collectionOf(db, "ana").importPurchases(file);
    const ben = collectionOf(db, "ben");

    expect(await ben.findLastImport("file-1")).toBeUndefined();
    expect(await ben.importPurchases(file)).toMatchObject({
      outcome: "imported",
    });
  });
});

describe("a purchase with copies already sold", () => {
  let id: string;
  const ana = () => collectionOf(db, "ana");

  beforeEach(async () => {
    ({ id } = await ana().addPurchase(bought));
    await sell(id, 2, "2026-10-20");
  });

  it("can be cut to the number sold, and no further", async () => {
    expect(
      await ana().changePurchase(id, { ...bought, quantity: 2 }),
    ).toMatchObject({
      outcome: "changed",
      purchase: { quantity: 2, remainingQuantity: 0 },
    });
    expect(await ana().changePurchase(id, { ...bought, quantity: 1 })).toEqual({
      outcome: "fewer-than-sold",
      soldQuantity: 2,
    });
    expect(await ana().findPurchase(id)).toMatchObject({ quantity: 2 });
  });

  it("can grow, and the new copies are all left", async () => {
    await ana().changePurchase(id, { ...bought, quantity: 10 });

    expect(await ana().findPurchase(id)).toMatchObject({
      quantity: 10,
      remainingQuantity: 8,
    });
  });

  it("can't be dated after its first sale", async () => {
    await sell(id, 1, "2026-10-25");
    const move = (purchasedOn: string) =>
      ana().changePurchase(id, { ...bought, purchasedOn });

    expect(await move("2026-10-20")).toMatchObject({ outcome: "changed" });
    expect(await move("2026-10-21")).toEqual({
      outcome: "after-sale",
      firstSoldOn: "2026-10-20",
    });
  });

  it("can't be deleted", async () => {
    expect(await ana().deletePurchase(id)).toEqual({
      outcome: "has-sales",
      firstSoldOn: "2026-10-20",
    });
    expect(await ana().findPurchase(id)).toBeDefined();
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
    expect(await ben.listPurchasesOf(printingId)).toEqual([]);
    expect(await ben.listDisposals()).toEqual([]);
    expect(await ben.findPurchase(id)).toBeUndefined();
  });

  it("can't be changed or deleted from", async () => {
    const ana = collectionOf(db, "ana");
    const before = await ana.addPurchase(bought);
    const ben = collectionOf(db, "ben");

    expect(
      await ben.changePurchase(before.id, { ...bought, costCents: 1 }),
    ).toEqual({ outcome: "missing" });
    expect(await ben.deletePurchase(before.id)).toEqual({ outcome: "missing" });
    expect(await ana.findPurchase(before.id)).toMatchObject(before);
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

describe("what a collector owns now", () => {
  it("lists each printing once, with only the purchases that have copies left", async () => {
    const ana = collectionOf(db, "ana");
    const soldOut = await ana.addPurchase(bought);
    const left = await ana.addPurchase({ ...bought, costCents: null });
    const other = await ana.addPurchase({
      ...bought,
      printingId: "printing-2",
    });
    await collectionOf(db, "ben").addPurchase(bought);
    await sell(soldOut.id, 3);
    await sell(left.id, 1);

    const owned = await ana.listOwnedPrintings();

    expect(owned.map(({ printing }) => printing.id)).toEqual([
      "printing-1",
      "printing-2",
    ]);
    expect(owned[0]).toMatchObject({
      printing: { name: "Test card", setName: "Test set" },
      purchases: [{ id: left.id, remainingQuantity: 2, costCents: null }],
    });
    expect(owned[1]!.purchases.map(({ id }) => id)).toEqual([other.id]);
  });

  it("gets the recent market sales of only those printings", async () => {
    const ana = collectionOf(db, "ana");
    const sale = (id: string, printingId: string, soldOn: string) => ({
      id,
      printingId,
      soldOn,
      priceCents: 100,
      title: "A sale",
      provider: "test",
      providerId: id,
    });
    await db
      .insert(marketSale)
      .values([
        sale("before", "printing-1", "2026-11-23"),
        sale("first", "printing-1", "2026-11-24"),
        sale("last", "printing-1", "2026-12-24"),
        sale("after", "printing-1", "2026-12-25"),
        sale("not-owned", "printing-2", "2026-12-01"),
      ]);
    const { id } = await ana.addPurchase(bought);
    // Two purchases of one printing don't repeat its sales.
    await ana.addPurchase(bought);
    const soldOut = await ana.addPurchase({
      ...bought,
      printingId: "printing-2",
    });
    await sell(soldOut.id, 3);

    const list = () => ana.listMarketSalesOfOwned("2026-12-24", 30);
    expect((await list()).map(({ soldOn }) => soldOn).sort()).toEqual([
      "2026-11-24",
      "2026-12-24",
    ]);

    // Sales were last gathered the day before, so that day's price stays.
    const { cardNumber } = (await ana.listOwnedPrintings())[0]!.printing;
    await db.insert(salesCheck).values({ cardNumber, checkedOn: "2026-12-23" });
    expect(await list()).toMatchObject([
      { soldOn: "2026-11-23", pricedOn: "2026-12-23" },
      { soldOn: "2026-11-24", pricedOn: "2026-12-23" },
    ]);

    await sell(id, 3);
    expect(await list()).toHaveLength(2);
    await db.delete(salesCheck);
    await db.delete(marketSale);
  });
});
