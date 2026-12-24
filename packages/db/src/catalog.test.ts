import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  PRINTINGS_PER_PAGE,
  type Database,
  card,
  cardSet,
  hasPrintings,
  listPrintingsWithNumbers,
  listSets,
  printing,
  searchPrintings,
} from "./index";
import { openEmptyDatabase } from "./testing/empty-database";

let db: Database;
let close: () => Promise<void>;

const cardRow = (number: string, name: string) => ({
  number,
  name,
  type: "character" as const,
  colors: ["Red"],
  traits: [],
});

const printingRow = (
  id: string,
  cardNumber: string,
  variant = "Regular",
  setCode = "TS01",
) => ({
  id,
  cardNumber,
  setCode,
  variant,
  rarity: "SR",
  language: "en",
  provider: "test",
  providerId: id,
});

beforeAll(async () => {
  ({ db, close } = await openEmptyDatabase());
  await db.insert(cardSet).values([
    { code: "TS01", name: "Lantern Sea" },
    { code: "TS02", name: "Teapot Isles" },
  ]);
  await db
    .insert(card)
    .values([
      cardRow("TS01-001", "Mira.D.Saltwind"),
      cardRow("TS01-002", "Tobin Reed"),
      cardRow("TS02-001", "Old Barnaby’s 100% Tea_pot"),
    ]);
  await db
    .insert(printing)
    .values([
      printingRow("tobin-reprint", "TS01-002", "Reprint", "TS02"),
      printingRow("tobin-parallel", "TS01-002", "Parallel"),
      printingRow("tobin-alternate", "TS01-002", "Alternate Art"),
      printingRow("tobin-regular", "TS01-002"),
      printingRow("mira-parallel", "TS01-001", "Parallel"),
      printingRow("mira-regular", "TS01-001"),
      printingRow("barnaby", "TS02-001", "Regular", "TS02"),
    ]);
}, 60_000);

afterAll(async () => {
  await close?.();
});

const idsFor = async (query: string) => {
  const { printings } = await searchPrintings(db, { query });
  return printings.map(({ id }) => id);
};

const MIRA = ["mira-regular", "mira-parallel"];

describe("searching the catalog", () => {
  it("lists every printing of a card number separately, the regular one first", async () => {
    expect(await idsFor("TS01-002")).toEqual([
      "tobin-regular",
      "tobin-alternate",
      "tobin-parallel",
      "tobin-reprint",
    ]);
  });

  it("gives back what a card tile shows", async () => {
    const { printings, total } = await searchPrintings(db, {
      query: "TS02-001",
    });

    expect(total).toBe(1);
    expect(printings).toEqual([
      {
        id: "barnaby",
        cardNumber: "TS02-001",
        name: "Old Barnaby’s 100% Tea_pot",
        setCode: "TS02",
        setName: "Teapot Isles",
        rarity: "SR",
        variant: "Regular",
        imageUrl: null,
      },
    ]);
  });

  it.each([
    ["part of a name", "salt"],
    ["other capital letters", "mIRA"],
    ["spaces instead of the dots in a name", "mira d saltwind"],
    ["words in another order", "saltwind mira"],
    ["extra spaces", "  mira   saltwind "],
    ["a number in small letters", "ts01-001"],
    ["a number without its dash", "ts01001"],
    ["a number with a space for its dash", "ts01 001"],
    ["a name and part of a number", "mira ts01"],
  ])("finds a card by %s", async (_, query) => {
    expect(await idsFor(query)).toEqual(MIRA);
  });

  it.each([
    ["a percent sign", "100%"],
    ["an underscore", "tea_pot"],
    ["a straight apostrophe", "barnaby's"],
    ["a curly apostrophe", "barnaby’s"],
  ])("treats %s as an ordinary character", async (_, query) => {
    expect(await idsFor(query)).toEqual(["barnaby"]);
  });

  it.each([
    ["a name that doesn't exist", "zzz"],
    ["words from two different cards", "mira tobin"],
    ["a wildcard", "m%a"],
    ["a quote", "' or 1=1 --"],
    ["more text than any card has", "mira ".repeat(500)],
  ])("finds nothing for %s", async (_, query) => {
    expect(await searchPrintings(db, { query })).toEqual({
      printings: [],
      total: 0,
    });
  });

  it("lists the whole catalog, by card number, for an empty search", async () => {
    expect(await idsFor(" ")).toEqual([
      ...MIRA,
      "tobin-regular",
      "tobin-alternate",
      "tobin-parallel",
      "tobin-reprint",
      "barnaby",
    ]);
  });

  // Last, because it adds many printings.
  it("splits a long list into pages without losing or repeating any", async () => {
    await db.insert(card).values(cardRow("TS09-001", "Many Faces"));
    const ids = Array.from(
      { length: PRINTINGS_PER_PAGE + 1 },
      (_, index) => `many-${index}`,
    );
    for (const id of ids) {
      await db.insert(printing).values(printingRow(id, "TS09-001", "Parallel"));
    }

    const pages = [];
    for (const page of [1, 2, 3]) {
      pages.push(await searchPrintings(db, { query: "many faces", page }));
    }

    expect(pages.map(({ printings }) => printings.length)).toEqual([
      PRINTINGS_PER_PAGE,
      1,
      0,
    ]);
    expect(pages.map(({ total }) => total)).toEqual(
      Array(3).fill(PRINTINGS_PER_PAGE + 1),
    );
    const found = pages.flatMap(({ printings }) => printings.map((p) => p.id));
    expect(found.sort()).toEqual(ids.sort());
  });
});

describe("looking up the cards in a file", () => {
  it("finds the English printings of exact card numbers", async () => {
    await db.insert(card).values(cardRow("TS08-001", "Two Languages"));
    await db
      .insert(printing)
      .values([
        printingRow("english", "TS08-001"),
        { ...printingRow("japanese", "TS08-001"), language: "ja" },
      ]);
    const numbers = ["TS08-001", "TS02-001", "TS02", "nothing' or 1=1"];

    const found = await listPrintingsWithNumbers(db, numbers);
    expect(found.map(({ id }) => id)).toEqual(["barnaby", "english"]);
    expect(await listPrintingsWithNumbers(db, [])).toEqual([]);
  });

  it("lists the sets", async () => {
    expect(await listSets(db)).toContainEqual({
      code: "TS02",
      name: "Teapot Isles",
    });
  });

  it("knows whether every printing exists", async () => {
    expect(await hasPrintings(db, ["barnaby", "barnaby"])).toBe(true);
    expect(await hasPrintings(db, ["barnaby", "nothing"])).toBe(false);
    expect(await hasPrintings(db, [])).toBe(true);
  });
});
