import { eq } from "drizzle-orm";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  type Database,
  IncompleteSetError,
  addLoadedCards,
  card,
  cardSet,
  collectionOf,
  countLoadedCards,
  findPrinting,
  finishSet,
  listPrintingsWithNumbers,
  listSetsToLoad,
  marketSale,
  printing,
  savePrintings,
  saveSets,
  searchPrintings,
  showPictures,
  user,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const PROVIDER = "test";
const MONDAY = new Date("2026-12-21T03:15:00Z");
const TUESDAY = new Date("2026-12-22T03:15:00Z");

const LANTERN = { id: "TS01: Lantern Sea", code: "TS01", name: "Lantern Sea" };

const listed = (id: string, changes: object = {}) => ({
  id,
  cardNumber: "TS01-002",
  name: "Tobin Reed",
  variant: "Regular",
  rarity: "SR",
  language: "en",
  imageUrl: `https://pictures.test/${id}.jpg`,
  ...changes,
});
const PARALLEL = listed("parallel", { variant: "Parallel" });

const load = async (
  printings: ReturnType<typeof listed>[],
  loadStartedAt = MONDAY,
  setCode = "TS01",
  arePicturesShown = false,
) => {
  const set = { provider: PROVIDER, setCode, loadStartedAt };
  await savePrintings(db, { ...set, arePicturesShown, printings });
  return finishSet(db, set);
};

const search = async (query = "") => {
  const { printings } = await searchPrintings(db, { query });
  return printings.map(({ name, variant }) => `${name}, ${variant}`);
};

const idOf = async (providerId: string) => {
  const [found] = await db
    .select({ id: printing.id })
    .from(printing)
    .where(eq(printing.providerId, providerId));
  return found!.id;
};

beforeEach(async () => {
  ({ db, close } = await openEmptyDatabase());
  await saveSets(db, PROVIDER, [LANTERN]);
}, 60_000);

afterEach(async () => {
  await close?.();
});

describe("saving sets", () => {
  const codes = async () =>
    (await listSetsToLoad(db, PROVIDER)).map(({ code, name }) => [code, name]);

  it("gives sets that share a code their own, the main one first", async () => {
    await saveSets(db, PROVIDER, [
      { id: "b", code: "TS02", name: "Teapot Isles Release Event" },
      { id: "a", code: "TS02", name: "Teapot Isles" },
    ]);

    expect(await codes()).toEqual([
      ["TS01", "Lantern Sea"],
      ["TS02", "Teapot Isles"],
      ["TS02-2", "Teapot Isles Release Event"],
    ]);
  });

  it("keeps a set's code when its name is corrected or a new one shares it", async () => {
    await saveSets(db, PROVIDER, [
      { ...LANTERN, name: "The Lantern Sea" },
      { id: "new", code: "TS01", name: "Sea" },
    ]);

    expect(await codes()).toEqual([
      ["TS01", "The Lantern Sea"],
      ["TS01-2", "Sea"],
    ]);
  });

  it("never touches a set from elsewhere", async () => {
    await db.insert(cardSet).values({ code: "TS03", name: "Sample" });

    await saveSets(db, PROVIDER, [{ id: "c", code: "TS03", name: "Real" }]);

    const [sample] = await db
      .select()
      .from(cardSet)
      .where(eq(cardSet.code, "TS03"));
    expect(sample).toMatchObject({ name: "Sample", provider: null });
    expect(await codes()).toContainEqual(["TS03-2", "Real"]);
  });

  it("lists new sets first, then the one loaded longest ago", async () => {
    await saveSets(db, PROVIDER, [
      { id: "b", code: "TS02", name: "Teapot Isles" },
      { id: "c", code: "TS03", name: "Compass Cove" },
    ]);
    await load([listed("one")], TUESDAY, "TS01");
    await load([listed("two"), listed("three")], MONDAY, "TS02");

    expect(
      (await listSetsToLoad(db, PROVIDER)).map(({ code, printings }) => [
        code,
        printings,
      ]),
    ).toEqual([
      ["TS03", 0],
      ["TS02", 2],
      ["TS01", 1],
    ]);
  });
});

describe("loading a set", () => {
  it("makes its cards findable, with every required detail", async () => {
    await load([listed("regular"), PARALLEL]);

    const { printings, total } = await searchPrintings(db, { query: "tobin" });

    expect(total).toBe(2);
    expect(printings[0]).toEqual({
      id: expect.any(String),
      cardNumber: "TS01-002",
      name: "Tobin Reed",
      setCode: "TS01",
      setName: "Lantern Sea",
      rarity: "SR",
      variant: "Regular",
      imageUrl: null,
    });
    const [saved] = await listPrintingsWithNumbers(db, ["TS01-002"]);
    expect(saved?.id).toBe(printings[0]?.id);
  });

  it("creates no duplicates the second time", async () => {
    await load([listed("regular"), PARALLEL]);
    const before = await db.select().from(card);
    const id = await idOf("regular");

    await load([listed("regular"), PARALLEL], TUESDAY);

    expect(await search()).toHaveLength(2);
    expect(await db.select().from(card)).toEqual(before);
    expect(await idOf("regular")).toBe(id);
  });

  it("corrects a card without changing anyone's collection", async () => {
    await load([listed("regular", { name: "Tobin Red", rarity: "R" })]);
    await db
      .insert(user)
      .values({ id: "mika", name: "Mika", email: "mika@example.com" });
    const collection = collectionOf(db, "mika");
    const added = await collection.addPurchase({
      printingId: await idOf("regular"),
      quantity: 2,
      costCents: 500,
      purchasedOn: "2026-12-20",
      condition: "near_mint",
    });

    await load([listed("regular")], TUESDAY);

    expect(await search()).toEqual(["Tobin Reed, Regular"]);
    const [owned] = await collection.listOwnedPrintings();
    expect(owned).toMatchObject({
      printing: { name: "Tobin Reed", rarity: "SR" },
      purchases: [{ id: added.id, quantity: 2, costCents: 500 }],
    });
  });

  it("keeps a card's details, which come from elsewhere", async () => {
    await load([listed("regular", { name: "Tobin Red" })]);
    expect(await db.select().from(card)).toMatchObject([
      { type: "unknown", colors: [], traits: [] },
    ]);
    const details = { type: "leader" as const, colors: ["Red"], power: 5000 };
    await db.update(card).set(details);

    await load([listed("regular")], TUESDAY);

    expect(await db.select().from(card)).toMatchObject([
      { name: "Tobin Reed", ...details },
    ]);
  });

  it("takes a card's name from its own set, not from a reprint", async () => {
    await saveSets(db, PROVIDER, [{ id: "p", code: "PROMO", name: "Promo" }]);
    await load([listed("promo", { name: "T. Reed" })], MONDAY, "PROMO");
    expect(await search()).toEqual(["T. Reed, Regular"]);

    await load([PARALLEL, listed("regular")]);
    await load([listed("promo", { name: "T. Reed" })], TUESDAY, "PROMO");

    expect(new Set(await search())).toEqual(
      new Set(["Tobin Reed, Regular", "Tobin Reed, Parallel"]),
    );
  });

  it("saves a full page at once", async () => {
    await load(
      Array.from({ length: 100 }, (_, place) =>
        listed(`card-${place}`, {
          cardNumber: `TS01-${String(place).padStart(3, "0")}`,
        }),
      ),
    );

    expect((await searchPrintings(db, { query: "ts01" })).total).toBe(100);
  });
});

describe("a printing the provider stopped listing", () => {
  it("is hidden from search but stays for the people who own it", async () => {
    await load([listed("regular"), PARALLEL]);
    const id = await idOf("parallel");
    await db.insert(marketSale).values({
      printingId: id,
      priceCents: 100,
      soldOn: "2026-12-20",
      title: "Tobin",
      provider: PROVIDER,
      providerId: "sale",
    });

    expect(await load([listed("regular")], TUESDAY)).toEqual({ hidden: 1 });

    expect(await search()).toEqual(["Tobin Reed, Regular"]);
    expect(await findPrinting(db, id)).toMatchObject({ variant: "Parallel" });
  });

  it("comes back when it's listed again", async () => {
    await load([listed("regular"), PARALLEL]);
    await load([listed("regular")], MONDAY);
    await load([listed("regular")], TUESDAY);
    await load([listed("regular"), PARALLEL], new Date("2026-12-23"));

    expect(await search()).toHaveLength(2);
  });

  it("isn't hidden when more than half of the set is gone", async () => {
    await load([listed("regular"), PARALLEL, listed("sp", { variant: "SP" })]);

    await expect(load([listed("regular")], TUESDAY)).rejects.toThrow(
      IncompleteSetError,
    );
    await expect(load([], TUESDAY)).rejects.toThrow(IncompleteSetError);

    expect(await search()).toHaveLength(3);
  });
});

it("shows new and corrected pictures at once when it's allowed", async () => {
  const pictures = async () =>
    (await searchPrintings(db, { query: "" })).printings.map(
      ({ imageUrl }) => imageUrl,
    );

  await load([listed("regular")], MONDAY, "TS01", true);
  expect(await pictures()).toEqual(["https://pictures.test/regular.jpg"]);

  const corrected = listed("regular", { imageUrl: "https://pictures.test/2" });
  await load([corrected], TUESDAY, "TS01", true);
  expect(await pictures()).toEqual(["https://pictures.test/2"]);
});

it("counts the cards it took from a provider on a day", async () => {
  const monday = { provider: PROVIDER, day: "2026-12-21" };

  await addLoadedCards(db, { ...monday, cards: 100 });
  await addLoadedCards(db, { ...monday, cards: 0 });
  await addLoadedCards(db, { ...monday, cards: 57 });

  expect(await countLoadedCards(db, monday)).toBe(157);
  expect(await countLoadedCards(db, { ...monday, day: "2026-12-22" })).toBe(0);
});

it("shows the provider's pictures only while it's allowed", async () => {
  await load([listed("regular")]);
  const picture = async () =>
    (await searchPrintings(db, { query: "" })).printings[0]!.imageUrl;

  await showPictures(db, PROVIDER, true);
  expect(await picture()).toBe("https://pictures.test/regular.jpg");

  await showPictures(db, PROVIDER, false);
  expect(await picture()).toBeNull();
});
