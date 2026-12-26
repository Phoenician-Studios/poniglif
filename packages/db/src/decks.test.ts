import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Database,
  card,
  cardSet,
  collectionOf,
  deck,
  deckCard,
  printing,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const contents = {
  name: "Red rush",
  leaderNumber: "TS01-001",
  cards: [
    { number: "TS01-003", quantity: 2 },
    { number: "TS01-002", quantity: 4 },
  ],
};

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values({ code: "TS01", name: "Test set" });
  const cardRow = (
    number: string,
    type: "leader" | "character",
    cost: number | null,
  ) => ({
    number,
    name: `Card ${number}`,
    type,
    cost,
    colors: ["Red"],
    traits: [],
  });
  await db
    .insert(card)
    .values([
      cardRow("TS01-001", "leader", null),
      cardRow("TS01-002", "character", 1),
      cardRow("TS01-003", "character", 5),
    ]);
  await db.insert(printing).values({
    id: "leader-regular",
    cardNumber: "TS01-001",
    setCode: "TS01",
    rarity: "L",
    variant: "Regular",
    language: "en",
    imageRef: "/leader.svg",
    provider: "test",
    providerId: "leader-regular",
  });
}, 60_000);

afterAll(async () => {
  await close?.();
});

beforeEach(async () => {
  await db.delete(user);
  await db.insert(user).values([
    { id: "ana", name: "", email: "ana@example.com" },
    { id: "ben", name: "", email: "ben@example.com" },
  ]);
});

const decksOf = (collectorId: string) => collectionOf(db, collectorId).decks;

const numbersIn = (saved?: {
  cards: { card: { number: string }; quantity: number }[];
}) => saved?.cards.map(({ card, quantity }) => [card.number, quantity]);

describe("a collector's own decks", () => {
  it("can be made, read, saved, renamed and deleted", async () => {
    const ana = decksOf("ana");
    const made = await ana.create(contents);

    expect(made).toMatchObject({
      name: "Red rush",
      format: "standard",
      leader: { number: "TS01-001", type: "leader", imageUrl: "/leader.svg" },
    });
    // The cheapest to play first.
    expect(numbersIn(made)).toEqual([
      ["TS01-002", 4],
      ["TS01-003", 2],
    ]);
    expect(await ana.find(made.id)).toEqual(made);

    const saved = await ana.save(made.id, {
      name: "Slow red",
      leaderNumber: null,
      cards: [{ number: "TS01-003", quantity: 9 }],
    });
    expect(saved).toMatchObject({ name: "Slow red", leader: null });
    expect(numbersIn(saved)).toEqual([["TS01-003", 9]]);
    expect(saved!.updatedAt.getTime()).toBeGreaterThanOrEqual(
      made.updatedAt.getTime(),
    );

    expect(await ana.rename(made.id, "Red again")).toBe(true);
    expect((await ana.find(made.id))!.name).toBe("Red again");

    expect(await ana.delete(made.id)).toBe(true);
    expect(await ana.delete(made.id)).toBe(false);
    expect(await ana.list()).toEqual([]);
    expect(await db.select().from(deckCard)).toEqual([]);
  });

  it("can be empty", async () => {
    const made = await decksOf("ana").create({
      name: "New deck",
      leaderNumber: null,
      cards: [],
    });

    expect(made).toMatchObject({ leader: null, cards: [] });
  });

  it("are listed newest first, each with its own cards", async () => {
    const ana = decksOf("ana");
    await ana.create(contents);
    await ana.create({
      name: "Second",
      leaderNumber: null,
      cards: [{ number: "TS01-002", quantity: 1 }],
    });

    const decks = await ana.list();
    expect(decks.map(({ name }) => name)).toEqual(["Second", "Red rush"]);
    expect(decks.map((saved) => numbersIn(saved))).toEqual([
      [["TS01-002", 1]],
      [
        ["TS01-002", 4],
        ["TS01-003", 2],
      ],
    ]);
  });

  it("are copied with their cards, Leader and format", async () => {
    const ana = decksOf("ana");
    const { id } = await ana.create({ ...contents, format: "extra" });
    const copy = (await ana.copy(id))!;

    expect(copy).toMatchObject({
      name: "Red rush copy",
      format: "extra",
      leader: { number: "TS01-001" },
    });
    await ana.save(copy.id, { ...contents, cards: [] });
    expect(numbersIn(await ana.find(id))).toHaveLength(2);
  });

  it("keep their format when it isn't sent", async () => {
    const ana = decksOf("ana");
    const { id } = await ana.create({ ...contents, format: "extra" });

    expect((await ana.save(id, contents))!.format).toBe("extra");
  });

  it("aren't changed at all when a card doesn't exist", async () => {
    const ana = decksOf("ana");
    const made = await ana.create(contents);

    await expect(
      ana.save(made.id, {
        name: "Broken",
        leaderNumber: null,
        cards: [{ number: "TS09-999", quantity: 1 }],
      }),
    ).rejects.toThrow();
    expect(await ana.find(made.id)).toEqual(made);
  });
});

describe("someone else's deck", () => {
  it("can't be read, changed, copied or deleted", async () => {
    const made = await decksOf("ana").create(contents);
    const ben = decksOf("ben");

    expect(await ben.list()).toEqual([]);
    expect(await ben.find(made.id)).toBeUndefined();
    expect(
      await ben.save(made.id, { name: "Ben's", leaderNumber: null, cards: [] }),
    ).toBeUndefined();
    expect(
      await ben.save(made.id, {
        ...contents,
        cards: [{ number: "TS01-001", quantity: 1 }],
      }),
    ).toBeUndefined();
    expect(await ben.rename(made.id, "Ben's")).toBe(false);
    expect(await ben.copy(made.id)).toBeUndefined();
    expect(await ben.delete(made.id)).toBe(false);

    expect(await decksOf("ana").list()).toEqual([made]);
    expect(await db.select().from(deck)).toHaveLength(1);
  });
});

it("deleting an account deletes its decks and no one else's", async () => {
  await decksOf("ana").create(contents);
  const bens = await decksOf("ben").create(contents);

  await db.delete(user).where(eq(user.id, "ana"));

  expect((await db.select().from(deck)).map(({ id }) => id)).toEqual([bens.id]);
  expect(await db.select().from(deckCard)).toHaveLength(2);
});
