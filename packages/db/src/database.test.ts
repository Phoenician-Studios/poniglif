import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  generateSQLiteDrizzleJson,
  generateSQLiteMigration,
} from "drizzle-kit/api";
import { and, count, eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getPlatformProxy } from "wrangler";
import {
  type Database,
  card,
  createDb,
  disposal,
  disposalAllocation,
  findDeckRules,
  marketSale,
  printing,
  purchase,
  user,
} from "./index";
import * as schema from "./schema";

const resetScript = fileURLToPath(
  new URL("../scripts/reset-local.mjs", import.meta.url),
);
const loadDeckRulesScript = fileURLToPath(
  new URL("../scripts/load-deck-rules.mjs", import.meta.url),
);
const wranglerConfig = fileURLToPath(
  new URL("../../../apps/web/wrangler.jsonc", import.meta.url),
);

const snapshots = fileURLToPath(
  new URL("../migrations/meta/", import.meta.url),
);

const latestSnapshot = () =>
  join(
    snapshots,
    readdirSync(snapshots)
      .filter((name) => name.endsWith("_snapshot.json"))
      .sort()
      .at(-1)!,
  );

// A folder of its own, so the tests never touch the developer's database.
const stateDir = mkdtempSync(join(tmpdir(), "poniglif-db-"));

const resetDatabase = () =>
  execFileSync(process.execPath, [resetScript, stateDir], { stdio: "pipe" });

const openDatabase = async () => {
  const { env, dispose } = await getPlatformProxy<{
    DB: Parameters<typeof createDb>[0];
  }>({
    configPath: wranglerConfig,
    persist: { path: join(stateDir, "v3") },
  });

  return { db: createDb(env.DB), dispose };
};

const readEverything = async (db: Database) => ({
  users: await db.select().from(user).orderBy(user.id),
  cards: await db.select().from(card).orderBy(card.number),
  printings: await db.select().from(printing).orderBy(printing.id),
  purchases: await db.select().from(purchase).orderBy(purchase.id),
  disposals: await db.select().from(disposal).orderBy(disposal.id),
  allocations: await db
    .select()
    .from(disposalAllocation)
    .orderBy(disposalAllocation.disposalId, disposalAllocation.purchaseId),
  sales: await db.select().from(marketSale).orderBy(marketSale.id),
  deckRules: await findDeckRules(db),
});

let db: Database;
let close: () => Promise<void>;

const reopen = async () => {
  const opened = await openDatabase();
  db = opened.db;
  close = opened.dispose;
};

beforeAll(async () => {
  resetDatabase();
  await reopen();
}, 120_000);

afterAll(async () => {
  await close?.();
  rmSync(stateDir, { recursive: true, force: true });
});

describe("resetting the local database", () => {
  it("gives the same result every time, whatever was there before", async () => {
    const first = await readEverything(db);
    await db.delete(marketSale);
    await db.update(user).set({ name: "Changed" });
    await close();

    resetDatabase();
    await reopen();

    expect(await readEverything(db)).toEqual(first);
  }, 120_000);
});

describe("loading the official deck rules", () => {
  it("replaces them, and names the cards that aren't in the catalog", async () => {
    const before = (await findDeckRules(db))!;
    const isOfficial = ({ source }: { source: string }) =>
      !source.endsWith("/sample-rules");
    await db.insert(card).values({
      number: "OP06-047",
      name: "Charlotte Pudding",
      type: "character",
      colors: ["Blue"],
      traits: [],
    });
    await close();

    const output = execFileSync(
      process.execPath,
      [loadDeckRulesScript, "--local", "--persist-to", stateDir],
      { encoding: "utf8", stdio: "pipe" },
    );
    await reopen();
    await db.delete(card).where(eq(card.number, "OP06-047"));

    // The sample cards' own rules are gone, like any other row there was.
    expect(await findDeckRules(db)).toEqual({
      ...before,
      restrictions: before.restrictions.filter(isOfficial),
      cardRules: before.cardRules.filter(isOfficial),
    });
    expect(output).toContain("aren't in the catalog");
    expect(output).toContain("OP14-020");
    expect(output).not.toContain("OP06-047");
  }, 120_000);

  it("keeps every kind of rule", async () => {
    const rules = await findDeckRules(db);

    expect(rules?.formats).toHaveLength(3);
    expect(rules?.restrictions).toContainEqual({
      kind: "banned",
      cardNumber: "OP06-047",
      startsOn: "2026-04-01",
      endsOn: null,
      source: "https://en.onepiece-cardgame.com/topics/029.php",
    });
    expect(rules?.restrictions).toContainEqual(
      expect.objectContaining({
        kind: "banned-pair",
        cardNumber: "OP07-115",
        otherCardNumber: "EB04-058",
      }),
    );
    expect(rules?.cardRules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "any-copies", cardNumber: "OP01-075" }),
        expect.objectContaining({ cardNumber: "ST06-008", block: 4 }),
        expect.objectContaining({
          kind: "every-format",
          cardNumber: "OP01-016",
        }),
        expect.objectContaining({
          cardNumber: "OP13-079",
          cost: 1,
          cardType: "event",
        }),
        expect.objectContaining({ cardNumber: "P-117", trait: "East Blue" }),
      ]),
    );
  });
});

describe("the migrations", () => {
  it("match the schema, so none was forgotten", async () => {
    const latest = await generateSQLiteDrizzleJson(schema);
    const migrated = JSON.parse(readFileSync(latestSnapshot(), "utf8"));

    expect(await generateSQLiteMigration(migrated, latest)).toEqual([]);
  });
});

describe("the sample data", () => {
  it("has a card with parallels", async () => {
    const printings = await db
      .select({ cardNumber: printing.cardNumber, variant: printing.variant })
      .from(printing);
    const cardsWith = (variant: string) =>
      printings
        .filter((row) => row.variant === variant)
        .map((row) => row.cardNumber);

    const regularCards = cardsWith("Regular");
    expect(
      cardsWith("Parallel").filter((number) => regularCards.includes(number)),
    ).not.toHaveLength(0);
  });

  it("has printings with no sales, one sale and several sales", async () => {
    const rows = await db
      .select({ sales: count(marketSale.id) })
      .from(printing)
      .leftJoin(marketSale, eq(marketSale.printingId, printing.id))
      .groupBy(printing.id);
    const salesCounts = rows.map((row) => row.sales);

    expect(salesCounts).toContain(0);
    expect(salesCounts).toContain(1);
    expect(Math.max(...salesCounts)).toBeGreaterThan(2);
  });

  it("has recent sales, so prices based on the last 30 days keep working", async () => {
    const recent = await db
      .select()
      .from(marketSale)
      .where(sql`${marketSale.soldOn} >= date('now', '-30 days')`);

    expect(recent.length).toBeGreaterThan(2);
  });

  it("stores a language on every printing", async () => {
    const languages = await db
      .selectDistinct({ language: printing.language })
      .from(printing);

    expect(languages).toEqual([{ language: "en" }]);
  });

  it("has one made-up collector with a collection", async () => {
    const collectors = await db.select().from(user);

    expect(collectors).toHaveLength(1);
    expect(collectors[0]?.email).toMatch(/@example\.com$/);
    expect(await db.$count(purchase)).toBeGreaterThan(2);
  });

  it("is marked as made up, on every printing and sale", async () => {
    const providers = [
      ...(await db.selectDistinct({ from: printing.provider }).from(printing)),
      ...(await db
        .selectDistinct({ from: marketSale.provider })
        .from(marketSale)),
    ];

    expect(new Set(providers.map((row) => row.from))).toEqual(
      new Set(["sample"]),
    );
  });

  it("counts copies sold the same way in purchases and disposals", async () => {
    const { purchases, disposals, allocations } = await readEverything(db);
    const copies = (rows: typeof allocations) =>
      rows.reduce((total, row) => total + row.quantity, 0);

    for (const row of purchases) {
      const sold = copies(allocations.filter((a) => a.purchaseId === row.id));
      expect(row.remainingQuantity, row.id).toBe(row.quantity - sold);
    }
    for (const row of disposals) {
      const taken = allocations.filter((a) => a.disposalId === row.id);
      expect(copies(taken), row.id).toBe(row.quantity);
      for (const { purchaseId } of taken) {
        const source = purchases.find((p) => p.id === purchaseId);
        expect(source?.userId).toBe(row.userId);
        expect(source?.printingId).toBe(row.printingId);
      }
    }
  });
});

describe("rules the database enforces", () => {
  const collectorId = "test-collector";
  const purchaseId = "test-purchase";
  const disposalId = "test-disposal";
  let printingId: string;

  const newPurchase = () => ({
    userId: collectorId,
    printingId,
    quantity: 2,
    remainingQuantity: 2,
    costCents: 500,
    purchasedOn: "2026-10-01",
  });
  const newDisposal = () => ({
    userId: collectorId,
    printingId,
    quantity: 1,
    priceCents: 900,
    feeCents: 0,
    soldOn: "2026-10-02",
  });

  /** Drizzle wraps the database's message, so look at the cause. */
  const reasonFor = async (query: PromiseLike<unknown>) => {
    try {
      await query;
    } catch (error) {
      return String((error as Error).cause ?? error);
    }
    return "accepted";
  };

  beforeAll(async () => {
    const [anyPrinting] = await db.select().from(printing).limit(1);
    printingId = anyPrinting!.id;
    await db.insert(user).values({
      id: collectorId,
      name: "Test Collector",
      email: "test.collector@example.com",
    });
    await db.insert(purchase).values({ ...newPurchase(), id: purchaseId });
    await db.insert(disposal).values({ ...newDisposal(), id: disposalId });
    await db
      .insert(disposalAllocation)
      .values({ disposalId, purchaseId, quantity: 1 });
  });

  it("refuses to take a purchase below 0 copies remaining", async () => {
    const oversell = db
      .update(purchase)
      .set({ remainingQuantity: sql`${purchase.remainingQuantity} - 3` })
      .where(eq(purchase.id, purchaseId));

    expect(await reasonFor(oversell)).toContain("purchase_remaining_quantity");
  });

  it.each([
    ["fewer than 0 copies remaining", { remainingQuantity: -1 }],
    ["more copies remaining than bought", { remainingQuantity: 3 }],
    ["no copies", { quantity: 0, remainingQuantity: 0 }],
    ["part of a copy", { quantity: 2.5 }],
    ["a negative cost", { costCents: -1 }],
    ["part of a cent", { costCents: 10.5 }],
    ["a date that doesn't exist", { purchasedOn: "2026-02-30" }],
    ["a date with a time", { purchasedOn: "2026-10-01T10:00:00Z" }],
  ])("refuses a purchase with %s", async (_, change) => {
    const insert = db.insert(purchase).values({ ...newPurchase(), ...change });

    expect(await reasonFor(insert)).toContain("CHECK constraint failed");
  });

  it.each([
    ["an unknown cost", { costCents: null }],
    ["a cost of 0", { costCents: 0 }],
  ])("accepts a purchase with %s", async (_, change) => {
    const insert = db.insert(purchase).values({ ...newPurchase(), ...change });

    expect(await reasonFor(insert)).toBe("accepted");
  });

  it.each([
    ["no copies", { quantity: 0 }],
    ["a negative price", { priceCents: -1 }],
    ["a negative fee", { feeCents: -1 }],
    ["a date that isn't a date", { soldOn: "yesterday" }],
  ])("refuses a disposal with %s", async (_, change) => {
    const insert = db.insert(disposal).values({ ...newDisposal(), ...change });

    expect(await reasonFor(insert)).toContain("CHECK constraint failed");
  });

  it("refuses the same market sale twice", async () => {
    const sale = {
      printingId,
      provider: "test",
      providerId: "sale-1",
      priceCents: 1000,
      soldOn: "2026-10-01",
      title: "Test sale",
    };
    await db.insert(marketSale).values(sale);

    expect(await reasonFor(db.insert(marketSale).values(sale))).toContain(
      "UNIQUE constraint failed",
    );
  });

  it("refuses the same printing from a provider twice", async () => {
    const [existing] = await db.select().from(printing).limit(1);
    const copy = db.insert(printing).values({ ...existing!, id: "another-id" });

    expect(await reasonFor(copy)).toContain("UNIQUE constraint failed");
  });

  it("refuses a purchase of a printing that doesn't exist", async () => {
    const insert = db
      .insert(purchase)
      .values({ ...newPurchase(), printingId: "missing" });

    expect(await reasonFor(insert)).toContain("FOREIGN KEY constraint failed");
  });

  it("refuses to delete a purchase that copies were sold from", async () => {
    const remove = db.delete(purchase).where(eq(purchase.id, purchaseId));

    expect(await reasonFor(remove)).toContain("FOREIGN KEY constraint failed");
  });

  it("saves all of a batch or none of it", async () => {
    const batch = db.batch([
      db.insert(disposal).values({ ...newDisposal(), id: "half-saved" }),
      db
        .update(purchase)
        .set({ remainingQuantity: -1 })
        .where(eq(purchase.id, purchaseId)),
    ]);

    expect(await reasonFor(batch)).toContain("CHECK constraint failed");
    expect(await db.$count(disposal, eq(disposal.id, "half-saved"))).toBe(0);
  });

  // Last, because it removes the collector the other tests use.
  it("deletes a collector's whole collection with their account", async () => {
    await db.delete(user).where(eq(user.id, collectorId));

    expect(await db.$count(purchase, eq(purchase.userId, collectorId))).toBe(0);
    expect(await db.$count(disposal, eq(disposal.userId, collectorId))).toBe(0);
    expect(
      await db.$count(
        disposalAllocation,
        and(
          eq(disposalAllocation.disposalId, disposalId),
          eq(disposalAllocation.purchaseId, purchaseId),
        ),
      ),
    ).toBe(0);
    expect(await db.$count(purchase)).toBeGreaterThan(0);
  });
});
