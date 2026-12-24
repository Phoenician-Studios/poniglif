import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Collection,
  type Database,
  type NewDisposal,
  card,
  cardSet,
  collectionOf,
  disposal,
  disposalAllocation,
  printing,
  purchase,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;
let ana: Collection;
let ben: Collection;

const printingId = "printing-1";
const sale: NewDisposal = {
  printingId,
  quantity: 3,
  priceCents: 1000,
  feeCents: 300,
  soldOn: "2026-08-22",
};

const buy = async (
  quantity: number,
  costCents: number | null,
  purchasedOn: string,
  collection = ana,
) => {
  const { id } = await collection.addPurchase({
    printingId,
    quantity,
    costCents,
    purchasedOn,
    condition: "near_mint",
  });
  return id;
};

/** Sells copies that have to be there, and gives the sale. */
const sell = async (changes: Partial<NewDisposal> = {}) => {
  const result = await ana.addDisposal({ ...sale, ...changes });
  if (result.outcome !== "saved") throw new Error(result.outcome);
  return result.disposal;
};

const remaining = async (...ids: string[]) =>
  Promise.all(
    ids.map(async (id) => (await ana.findPurchase(id))?.remainingQuantity),
  );

const copiesOf = (copies: { purchaseId: string; quantity: number }[]) =>
  Object.fromEntries(
    copies.map(({ purchaseId, quantity }) => [purchaseId, quantity]),
  );

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  ana = collectionOf(db, "ana");
  ben = collectionOf(db, "ben");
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

let first: string;
let second: string;

beforeEach(async () => {
  await db.delete(disposal);
  await db.delete(purchase);
  second = await buy(2, 800, "2026-03-14");
  first = await buy(2, 500, "2026-02-07");
});

describe("recording a disposal", () => {
  it("takes the oldest copies, and remembers which", async () => {
    const saved = await sell();

    const expected = {
      ...sale,
      id: saved.id,
      userId: "ana",
      copies: [
        {
          purchaseId: first,
          quantity: 2,
          costCents: 500,
          purchasedOn: "2026-02-07",
        },
        {
          purchaseId: second,
          quantity: 1,
          costCents: 800,
          purchasedOn: "2026-03-14",
        },
      ],
    };
    expect(saved).toMatchObject(expected);
    expect(await ana.findDisposal(saved.id)).toEqual(saved);
    expect(await ana.listDisposals()).toEqual([saved]);
    expect(await ana.listDisposalsOf(printingId)).toEqual([saved]);
    expect(await ana.listDisposalsOf("printing-2")).toEqual([]);
    expect(await remaining(first, second)).toEqual([0, 1]);
    expect(await ana.countCards()).toBe(1);
  });

  it("starts with the copies the collector picks", async () => {
    const { copies } = await sell({ firstPurchaseId: second });

    expect(copiesOf(copies)).toEqual({ [second]: 2, [first]: 1 });
    expect(await remaining(first, second)).toEqual([1, 0]);
  });

  it("refuses more copies than are owned", async () => {
    expect(await ana.addDisposal({ ...sale, quantity: 5 })).toEqual({
      outcome: "not-enough",
      ownedQuantity: 4,
    });
    expect(
      await ana.addDisposal({ ...sale, printingId: "printing-2" }),
    ).toEqual({ outcome: "not-enough", ownedQuantity: 0 });
    expect(await remaining(first, second)).toEqual([2, 2]);
  });

  it("refuses a date before one of the copies was bought", async () => {
    const early = { ...sale, soldOn: "2026-03-13" };

    expect(await ana.addDisposal(early)).toEqual({
      outcome: "before-purchase",
      purchasedOn: "2026-03-14",
    });
    expect(await ana.addDisposal({ ...early, quantity: 2 })).toMatchObject({
      outcome: "saved",
    });
    expect(
      await ana.addDisposal({ ...sale, quantity: 1, soldOn: "2026-03-14" }),
    ).toMatchObject({ outcome: "saved" });
  });

  it("refuses to start with copies that aren't there", async () => {
    const bens = await buy(3, 100, "2026-01-01", ben);
    await sell({ quantity: 2 });

    for (const firstPurchaseId of [bens, first, "nothing"]) {
      expect(
        await ana.addDisposal({ ...sale, quantity: 1, firstPurchaseId }),
      ).toEqual({ outcome: "no-such-copies" });
    }
    expect(await ben.countCards()).toBe(3);
  });

  it("can use copies from many purchases at once", async () => {
    for (let day = 0; day < 65; day += 1) await buy(1, day, "2026-04-01");
    const { id } = await sell({ quantity: 69 });

    expect((await ana.findDisposal(id))?.copies).toHaveLength(67);
    expect(await ana.countCards()).toBe(0);
  });
});

describe("changes at the same moment", () => {
  it("never sell the same copy twice", async () => {
    const results = await Promise.all(
      Array.from({ length: 4 }, () => ana.addDisposal(sale)),
    );

    expect(results.map(({ outcome }) => outcome).sort()).toEqual([
      "not-enough",
      "not-enough",
      "not-enough",
      "saved",
    ]);
    expect(await ana.listDisposals()).toHaveLength(1);
    expect(await ana.countCards()).toBe(1);
  });

  it("never lose or invent copies", async () => {
    const { id } = await sell();
    await Promise.all([
      ana.changeDisposal(id, { ...sale, quantity: 1 }),
      ana.changeDisposal(id, { ...sale, firstPurchaseId: second }),
      ana.changePurchase(second, {
        quantity: 2,
        costCents: 1,
        purchasedOn: "2026-08-23",
        condition: "damaged",
      }),
      ana.deletePurchase(second),
    ]);

    const [saved] = await ana.listDisposals();
    const sold = saved!.copies.reduce((sum, copy) => sum + copy.quantity, 0);
    const bought = (await ana.listPurchases()).reduce(
      (sum, { quantity }) => sum + quantity,
      0,
    );
    expect(sold).toBe(saved!.quantity);
    expect(await ana.countCards()).toBe(bought - sold);
    for (const { purchasedOn } of saved!.copies) {
      expect(purchasedOn <= saved!.soldOn).toBe(true);
    }
  });

  it("make the copies be chosen again", async () => {
    // Changes the purchase after the copies are chosen, just before the save.
    let isFirst = true;
    const racing: Database = Object.create(db, {
      batch: {
        value: async (...statements: Parameters<Database["batch"]>) => {
          if (isFirst) {
            isFirst = false;
            await db
              .update(purchase)
              .set({ purchasedOn: "2026-09-01" })
              .where(eq(purchase.id, first));
          }
          return db.batch(...statements);
        },
      },
    });

    const result = await collectionOf(racing, "ana").addDisposal({
      ...sale,
      quantity: 1,
    });

    expect(isFirst).toBe(false);
    expect(result).toMatchObject({
      outcome: "saved",
      disposal: { copies: [{ purchaseId: second, quantity: 1 }] },
    });
    expect(await ana.listDisposals()).toHaveLength(1);
    expect(await remaining(first, second)).toEqual([2, 1]);
  });
});

describe("changing a disposal", () => {
  it("gives copies back and takes others", async () => {
    const { id } = await sell();
    const changes = {
      quantity: 1,
      priceCents: 1500,
      feeCents: 0,
      soldOn: "2026-08-23",
    };

    expect(
      await ana.changeDisposal(id, { ...changes, firstPurchaseId: second }),
    ).toMatchObject({ outcome: "saved", disposal: { ...changes, id } });
    expect(await ana.findDisposal(id)).toMatchObject({
      ...changes,
      copies: [{ purchaseId: second, quantity: 1 }],
    });
    expect(await remaining(first, second)).toEqual([2, 1]);
  });

  it("keeps its copies without a new pick, whatever was bought since", async () => {
    const { id, copies } = await sell({ firstPurchaseId: second });
    await buy(2, 100, "2026-01-01");

    expect(
      await ana.changeDisposal(id, { ...sale, priceCents: 1200 }),
    ).toMatchObject({ outcome: "saved", disposal: { priceCents: 1200 } });
    const saved = await ana.findDisposal(id);
    expect(copiesOf(saved!.copies)).toEqual(copiesOf(copies));
  });

  it("can use its own copies again, and no more than that", async () => {
    const { id } = await sell();

    expect(await ana.listCopiesToSell(printingId)).toHaveLength(1);
    expect(copiesOf(await ana.listCopiesToSell(printingId, id))).toEqual({
      [first]: 2,
      [second]: 2,
    });
    expect(await ana.changeDisposal(id, { ...sale, quantity: 5 })).toEqual({
      outcome: "not-enough",
      ownedQuantity: 4,
    });
    expect(
      await ana.changeDisposal(id, { ...sale, quantity: 4 }),
    ).toMatchObject({ outcome: "saved" });
    expect(await ana.countCards()).toBe(0);
  });

  it("keeps its copies when only the price changes", async () => {
    const { id, copies } = await sell();
    await buy(1, 100, "2026-01-01");

    await ana.changeDisposal(id, {
      ...sale,
      priceCents: 1,
      firstPurchaseId: first,
    });

    expect((await ana.findDisposal(id))?.copies).toEqual(copies);
  });

  it("refuses a date before its copies were bought", async () => {
    const { id } = await sell();

    expect(
      await ana.changeDisposal(id, { ...sale, soldOn: "2026-03-01" }),
    ).toEqual({ outcome: "before-purchase", purchasedOn: "2026-03-14" });
    expect(await ana.findDisposal(id)).toMatchObject({ soldOn: sale.soldOn });
  });
});

describe("removing a disposal", () => {
  it("returns its copies, so the purchases can be removed too", async () => {
    const { id } = await sell();
    const other = await sell({ quantity: 1 });

    expect(await ana.deleteDisposal(id)).toBe(true);
    expect(await ana.deleteDisposal(id)).toBe(false);
    expect(await remaining(first, second)).toEqual([2, 1]);
    expect(await ana.listDisposals()).toEqual([other]);
    expect(await db.$count(disposalAllocation)).toBe(1);
    expect(await ana.deletePurchase(first)).toEqual({ outcome: "deleted" });
  });
});

describe("someone else's disposals", () => {
  it("can't be read, changed or removed", async () => {
    const saved = await sell();

    expect(await ben.listDisposals()).toEqual([]);
    expect(await ben.findDisposal(saved.id)).toBeUndefined();
    expect(await ben.listCopiesToSell(printingId, saved.id)).toEqual([]);
    expect(await ben.changeDisposal(saved.id, sale)).toEqual({
      outcome: "missing",
    });
    expect(await ben.deleteDisposal(saved.id)).toBe(false);
    expect(await ana.findDisposal(saved.id)).toEqual(saved);
    expect(await remaining(first, second)).toEqual([0, 1]);
  });
});
