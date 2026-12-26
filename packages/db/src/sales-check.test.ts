import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type CheckedCard,
  type Database,
  type FoundSale,
  card,
  cardSet,
  collectionOf,
  findCardToMatch,
  findPricedOn,
  listCardsToCheck,
  listPrintingsToPrice,
  listUnmatchedSales,
  marketSale,
  printing,
  referencePrice,
  salesCheck,
  saveCheckedCard,
  saveReferencePrices,
  unmatchedSale,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const today = "2026-12-24";

const sale = (providerId: string, changes: Partial<FoundSale> = {}) => ({
  title: `Made-up listing ${providerId}`,
  priceCents: 500,
  shippingCents: null,
  soldOn: "2026-12-20",
  provider: "test",
  providerId,
  ...changes,
});

const save = (changes: Partial<CheckedCard>) =>
  saveCheckedCard(db, {
    cardNumber: "TS01-001",
    checkedOn: today,
    missing: null,
    provider: "test",
    matched: [],
    setAside: [],
    dropped: [],
    ...changes,
  });

const unmatched = async () =>
  (
    await listUnmatchedSales(db, { cardNumber: "TS01-001", provider: "test" })
  ).map(({ providerId }) => providerId);

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(user).values({ id: "ana", name: "", email: "a@example.com" });
  await db.insert(cardSet).values({ code: "TS01", name: "Test set" });
  await db.insert(card).values(
    ["TS01-001", "TS01-002", "TS01-003", "TS01-004"].map((number) => ({
      number,
      name: `Card ${number}`,
      type: "event" as const,
      colors: ["red" as const],
      traits: [],
    })),
  );
  await db.insert(printing).values(
    [
      { id: "one", cardNumber: "TS01-001", variant: "Regular" },
      { id: "one-alt", cardNumber: "TS01-001", variant: "Alternate Art" },
      { id: "two", cardNumber: "TS01-002", variant: "Regular" },
      { id: "three", cardNumber: "TS01-003", variant: "Regular" },
      {
        id: "japanese",
        cardNumber: "TS01-004",
        variant: "Regular",
        language: "ja",
      },
    ].map((row) => ({
      setCode: "TS01",
      rarity: "C",
      language: "en",
      provider: "test",
      providerId: `provider-${row.id}`,
      ...row,
    })),
  );
}, 60_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await db.delete(marketSale);
  await db.delete(unmatchedSale);
  await db.delete(salesCheck);
  await db.delete(referencePrice);
});

describe("choosing the cards to check", () => {
  it("takes owned cards first, then the longest waiting", async () => {
    const { id } = await collectionOf(db, "ana").addPurchase({
      printingId: "three",
      quantity: 1,
      costCents: null,
      purchasedOn: "2026-12-01",
      condition: "near_mint",
    });
    await db.insert(salesCheck).values([
      { cardNumber: "TS01-001", checkedOn: "2026-12-20" },
      { cardNumber: "TS01-003", checkedOn: "2026-12-23" },
    ]);

    const list = (changes = {}) =>
      listCardsToCheck(db, {
        provider: "test",
        today,
        othersBefore: "2026-12-21",
        limit: 10,
        ...changes,
      });

    // The fourth card has no English printing.
    expect(await list()).toMatchObject([
      { number: "TS01-003", checkedOn: "2026-12-23" },
      { number: "TS01-002", checkedOn: null },
      { number: "TS01-001", checkedOn: "2026-12-20" },
    ]);
    expect(await list({ limit: 1 })).toHaveLength(1);
    expect(await list({ provider: "another" })).toEqual([]);

    await save({ cardNumber: "TS01-003" });
    const numbers = async (changes = {}) =>
      (await list(changes)).map(({ number }) => number);
    expect(await numbers()).toEqual(["TS01-002", "TS01-001"]);
    // Nobody owns the first card, so it can wait longer.
    expect(await numbers({ othersBefore: "2026-12-20" })).toEqual(["TS01-002"]);
    await collectionOf(db, "ana").deletePurchase(id);
  });
});

describe("reference prices", () => {
  it("are asked for again only once they are old", async () => {
    const list = async () =>
      (
        await listPrintingsToPrice(db, {
          cardNumbers: ["TS01-001", "TS01-004"],
          provider: "test",
          olderThan: "2026-12-10",
        })
      ).map(({ id }) => id);
    expect(await list()).toEqual(["one", "one-alt"]);

    await saveReferencePrices(
      db,
      [{ printingId: "one", priceCents: 100 }],
      "2026-12-09",
    );
    expect(await list()).toEqual(["one", "one-alt"]);

    await saveReferencePrices(
      db,
      [
        { printingId: "one", priceCents: 200 },
        // The provider knows the printing but has no price for it.
        { printingId: "one-alt", priceCents: null },
      ],
      "2026-12-10",
    );
    expect(await list()).toEqual([]);
    expect(
      await findCardToMatch(db, { cardNumber: "TS01-001", provider: "test" }),
    ).toEqual({
      number: "TS01-001",
      name: "Card TS01-001",
      printings: [
        {
          id: "one",
          variant: "Regular",
          setCode: "TS01",
          setName: "Test set",
          referenceCents: 200,
        },
        {
          id: "one-alt",
          variant: "Alternate Art",
          setCode: "TS01",
          setName: "Test set",
          referenceCents: null,
        },
      ],
    });
  });

  it("can be saved for more printings than one statement holds", async () => {
    await saveReferencePrices(
      db,
      Array.from({ length: 120 }, () => ({ printingId: "one", priceCents: 7 })),
      today,
    );
    expect(await db.select().from(referencePrice)).toHaveLength(1);
  });
});

describe("saving what a check found", () => {
  it("adds nothing when the same sales are found again", async () => {
    const matched = Array.from({ length: 25 }, (_, index) => ({
      ...sale(`sale-${index}`, { shippingCents: 150 }),
      printingId: "one",
    }));
    expect(await save({ matched })).toEqual({ added: 25 });
    expect(await save({ matched })).toEqual({ added: 0 });

    const saved = await db.select().from(marketSale);
    expect(saved).toHaveLength(25);
    expect(saved[0]).toMatchObject({ priceCents: 500, shippingCents: 150 });
  });

  it("keeps sales set aside until they are matched or dropped", async () => {
    const setAside = ["a", "b", "c"].map((id) => ({
      ...sale(id),
      reason: "price-differs" as const,
    }));
    await save({ setAside });
    await save({ setAside });
    expect((await unmatched()).sort()).toEqual(["a", "b", "c"]);
    expect(await db.select().from(marketSale)).toEqual([]);

    await save({
      matched: [{ ...sale("a"), printingId: "one" }],
      dropped: ["b"],
    });
    expect(await unmatched()).toEqual(["c"]);

    // A matched sale isn't set aside again when it's found later.
    await save({ setAside });
    expect((await unmatched()).sort()).toEqual(["b", "c"]);
  });

  it("forgets unmatched sales too old to change a price", async () => {
    await save({
      setAside: [
        {
          ...sale("old", { soldOn: "2026-08-25" }),
          reason: "unknown-version",
        },
        {
          ...sale("kept", { soldOn: "2026-08-26" }),
          reason: "unknown-version",
        },
      ],
    });
    expect(await unmatched()).toEqual(["kept"]);
  });

  it("saves nothing, not even the date, when a part of it fails", async () => {
    await expect(
      save({ matched: [{ ...sale("a"), printingId: "no such printing" }] }),
    ).rejects.toThrow();
    expect(await db.select().from(salesCheck)).toEqual([]);
  });
});

describe("the day a card's prices are for", () => {
  const pricedOn = () => findPricedOn(db, "TS01-001", today);

  it("is today until its sales are gathered for the first time", async () => {
    expect(await pricedOn()).toBe(today);
  });

  it("is the last day its sales were gathered, and never goes back", async () => {
    await save({ checkedOn: "2026-12-22" });
    expect(await pricedOn()).toBe("2026-12-22");
    await save({ checkedOn: "2026-12-21" });
    expect(await pricedOn()).toBe("2026-12-22");
    await save({ checkedOn: "2026-12-25" });
    expect(await pricedOn()).toBe(today);
  });
});
