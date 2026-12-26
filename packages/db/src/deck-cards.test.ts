import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type CardDetails,
  DECK_CARDS_PER_PAGE,
  type Database,
  card,
  cardSet,
  findCardTypes,
  findLeader,
  listCardsWithColors,
  printing,
  saveCardDetails,
  searchDeckCards,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values({ code: "TS01", name: "Test set" });
}, 60_000);

afterAll(async () => {
  await close?.();
});

const details = (
  number: string,
  changes: Partial<CardDetails> = {},
): CardDetails => ({
  number,
  type: "character",
  colors: ["Red"],
  cost: 3,
  power: 4000,
  counter: 1000,
  attribute: "Slash",
  traits: ["Lantern Crew"],
  effect: "Draw 1 card.",
  blockNumber: 4,
  ...changes,
});

const unknown = (number: string, name = `Card ${number}`) => ({
  number,
  name,
  type: "unknown" as const,
  colors: [],
  traits: [],
});

const version = (
  cardNumber: string,
  variant = "Regular",
  changes: Partial<typeof printing.$inferInsert> = {},
) => ({
  id: `${cardNumber}-${variant}`,
  cardNumber,
  setCode: "TS01",
  rarity: "C",
  variant,
  language: "en",
  provider: "test",
  providerId: `${cardNumber}-${variant}`,
  ...changes,
});

const LOADED = [
  details("TS01-001", { type: "leader", cost: 0, counter: 0, power: 5000 }),
  details("TS01-002", { cost: 7, colors: ["Red", "Blue"], power: 0 }),
  details("TS01-003", { cost: 1, colors: ["Green"], counter: 0 }),
  details("TS01-004", {
    type: "event",
    cost: 2,
    power: 0,
    counter: 0,
    attribute: " ",
    effect: "",
  }),
  details("TS01-005", { type: "stage", cost: 0, power: 0, counter: 0 }),
  details("TS01-006", { type: "don", cost: 0, power: 0, counter: 0 }),
];

beforeEach(async () => {
  await db.delete(printing);
  await db.delete(card);
  await db
    .insert(card)
    .values([
      ...LOADED.map(({ number }) => unknown(number)),
      unknown("TS01-007", "Card without details"),
    ]);
  for (const { number } of LOADED) {
    await db.insert(printing).values(version(number));
  }
  await saveCardDetails(db, LOADED);
});

const readCard = async (number: string) =>
  (await db.select().from(card).where(eq(card.number, number)))[0];

describe("loading the details of cards", () => {
  it("stores a detail that a card doesn't have as empty, not zero", async () => {
    expect(await readCard("TS01-001")).toMatchObject({
      type: "leader",
      cost: null,
      counter: null,
      power: 5000,
    });
    // It really has 0 power.
    expect(await readCard("TS01-002")).toMatchObject({ power: 0, cost: 7 });
    expect(await readCard("TS01-003")).toMatchObject({ counter: null });
    expect(await readCard("TS01-004")).toMatchObject({
      type: "event",
      cost: 2,
      power: null,
      counter: null,
      attribute: null,
      effect: null,
    });
    // A stage can really cost 0.
    expect(await readCard("TS01-005")).toMatchObject({ cost: 0, power: null });
    expect(await readCard("TS01-006")).toMatchObject({ cost: null });
  });

  it("keeps both colors of a card, and its name", async () => {
    expect(await readCard("TS01-002")).toMatchObject({
      name: "Card TS01-002",
      colors: ["Red", "Blue"],
      traits: ["Lantern Crew"],
      blockNumber: 4,
    });
  });

  it("changes nothing the second time, and then only what was corrected", async () => {
    const before = await db.select().from(card).orderBy(card.number);

    expect(await saveCardDetails(db, LOADED)).toBe(0);
    expect(await db.select().from(card).orderBy(card.number)).toEqual(before);

    const corrected = LOADED.map((loaded) =>
      loaded.number === "TS01-002" ? { ...loaded, power: 9000 } : loaded,
    );
    expect(await saveCardDetails(db, corrected)).toBe(1);
    expect((await readCard("TS01-002"))!.power).toBe(9000);
  });

  it("adds no cards that aren't in the catalog", async () => {
    expect(await saveCardDetails(db, [details("TS09-001")])).toBe(0);
    expect(await readCard("TS09-001")).toBeUndefined();
  });

  it("takes a whole set at once", async () => {
    const numbers = Array.from(
      { length: 450 },
      (_, index) => `TS02-${String(index + 1).padStart(3, "0")}`,
    );
    for (let start = 0; start < 450; start += 15) {
      await db
        .insert(card)
        .values(numbers.slice(start, start + 15).map((n) => unknown(n)));
    }

    expect(
      await saveCardDetails(
        db,
        numbers.map((number) => details(number)),
      ),
    ).toBe(450);
  });
});

const numbersFor = async (search: Parameters<typeof searchDeckCards>[1]) =>
  (await searchDeckCards(db, search)).cards.map(({ number }) => number);

describe("finding cards for a deck", () => {
  it("lists what goes in the deck, cheapest first", async () => {
    expect(await numbersFor({})).toEqual([
      "TS01-005",
      "TS01-003",
      "TS01-004",
      "TS01-002",
    ]);
  });

  it("lists only cards with one of the colors", async () => {
    expect(await numbersFor({ colors: ["Green"] })).toEqual(["TS01-003"]);
    expect(await numbersFor({ colors: ["Blue", "Green"] })).toEqual([
      "TS01-003",
      "TS01-002",
    ]);
    expect(await numbersFor({ colors: [] })).toEqual([]);
  });

  it("searches by name, number and type", async () => {
    expect(await numbersFor({ query: "ts01002" })).toEqual(["TS01-002"]);
    expect(await numbersFor({ query: "card", types: ["event"] })).toEqual([
      "TS01-004",
    ]);
    expect(await numbersFor({ types: ["leader"] })).toEqual(["TS01-001"]);
    expect(await numbersFor({ query: "without details" })).toEqual([]);
    expect(await numbersFor({ query: "x".repeat(101) })).toEqual([]);
  });

  it("shows the regular printing's picture, or another's without it", async () => {
    await db
      .update(printing)
      .set({ imageRef: "/regular.svg" })
      .where(eq(printing.id, "TS01-002-Regular"));
    await db
      .insert(printing)
      .values([
        version("TS01-002", "Alternate Art", { imageRef: "/alternate.svg" }),
        version("TS01-003", "Alternate Art", { imageRef: "/other.svg" }),
      ]);

    const { cards } = await searchDeckCards(db);
    expect(
      Object.fromEntries(
        cards.map(({ number, imageUrl }) => [number, imageUrl]),
      ),
    ).toEqual({
      "TS01-002": "/regular.svg",
      "TS01-003": "/other.svg",
      "TS01-004": null,
      "TS01-005": null,
    });
  });

  it("leaves out cards that the provider no longer lists", async () => {
    await db.insert(printing).values(version("TS01-002", "Alternate Art"));
    await db
      .update(printing)
      .set({ hiddenAt: new Date() })
      .where(inArray(printing.id, ["TS01-002-Regular", "TS01-003-Regular"]));

    const { cards, total } = await searchDeckCards(db);
    expect(cards.map(({ number }) => number)).toEqual([
      "TS01-005",
      "TS01-004",
      "TS01-002",
    ]);
    expect(total).toBe(3);
  });

  it("comes in pages, with the total", async () => {
    const extra = Array.from({ length: DECK_CARDS_PER_PAGE }, (_, index) => ({
      ...unknown(`TS03-${index + 10}`),
      type: "event" as const,
    }));
    for (const row of extra) {
      await db.insert(card).values(row);
      await db.insert(printing).values(version(row.number));
    }

    const first = await searchDeckCards(db);
    const second = await searchDeckCards(db, { page: 2 });
    expect(first.total).toBe(DECK_CARDS_PER_PAGE + 4);
    expect(first.cards).toHaveLength(DECK_CARDS_PER_PAGE);
    expect(second.cards).toHaveLength(4);
  });

  it("tells the type of each card number that exists", async () => {
    expect(
      await findCardTypes(db, ["TS01-001", "TS01-007", "TS09-001"]),
    ).toEqual(
      new Map([
        ["TS01-001", "leader"],
        ["TS01-007", "unknown"],
      ]),
    );
  });
});

describe("the cards to suggest a deck from", () => {
  it("lists every card of the colors that can go in a deck", async () => {
    const numbersOf = async (colors: string[]) =>
      (await listCardsWithColors(db, colors)).map(({ number }) => number);
    expect(await numbersOf(["Blue"])).toEqual(["TS01-002"]);
    // No Leader, no DON!! card, and no card without details.
    expect(await numbersOf(["Red", "Green"])).toEqual([
      "TS01-002",
      "TS01-003",
      "TS01-004",
      "TS01-005",
    ]);
  });

  it("leaves out cards that the provider stopped listing", async () => {
    await db
      .update(printing)
      .set({ hiddenAt: new Date() })
      .where(inArray(printing.cardNumber, ["TS01-001", "TS01-002"]));
    expect(await listCardsWithColors(db, ["Blue"])).toEqual([]);
    expect(await findLeader(db, "TS01-001")).toBeUndefined();
  });

  it("finds a Leader, and nothing else", async () => {
    expect(await findLeader(db, "TS01-001")).toMatchObject({
      number: "TS01-001",
      type: "leader",
    });
    expect(await findLeader(db, "TS01-002")).toBeUndefined();
    expect(await findLeader(db, "TS99-999")).toBeUndefined();
  });
});
