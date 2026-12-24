import type { CatalogPrinting } from "@poniglif/db";
import { describe, expect, it } from "vitest";
import {
  type ImportRow,
  importPreview,
  matchRows,
  newImport,
  usualCardNumber,
} from "./import-rules";

const printing = (
  id: string,
  cardNumber: string,
  name: string,
  variant: string,
  setCode = "TS01",
): CatalogPrinting => ({
  id,
  cardNumber,
  name,
  variant,
  setCode,
  setName: setCode,
  rarity: "R",
  imageUrl: null,
});

const catalog = {
  sets: [
    { code: "TS01", name: "Sample Set: Lantern Sea" },
    { code: "TS02", name: "Sample Set: Teapot Isles" },
  ],
  printings: [
    printing("tobin-regular", "TS01-002", "Tobin Reed", "Regular"),
    printing("tobin-parallel", "TS01-002", "Tobin Reed", "Parallel"),
    printing("tobin-parallel-2", "TS01-002", "Tobin Reed", "Parallel", "TS02"),
    printing("tobin-alternate", "TS01-002", "Tobin Reed", "Alternate Art"),
    printing("barnaby", "TS02-001", "Old Barnaby", "Regular", "TS02"),
  ],
};

const match = (row: Partial<ImportRow>) => {
  const all = {
    row: 2,
    cardNumber: "TS01-002",
    name: "",
    printing: "",
    set: "",
  };
  const [result] = matchRows([{ ...all, ...row }], catalog);
  return result!.reason ?? ("printingId" in result! ? result.printingId : "");
};

describe("finding the card for a row", () => {
  it.each([
    ["the only printing of its number", { cardNumber: "TS02-001" }, "barnaby"],
    ["the printing it names", { printing: "regular" }, "tobin-regular"],
    ["another word for it", { printing: "Alt Art" }, "tobin-alternate"],
    [
      "the printing in the set it names",
      { printing: "Parallel", set: "Sample Set - Teapot Isles" },
      "tobin-parallel-2",
    ],
    ["a set's code", { printing: "Parallel", set: "ts01" }, "tobin-parallel"],
    ["a set only we have once", { set: "TS02" }, "tobin-parallel-2"],
    [
      "part of the name",
      { cardNumber: "TS02-001", name: "BARNABY" },
      "barnaby",
    ],
    [
      "a set we don't know, which says nothing",
      { cardNumber: "TS02-001", set: "Promos" },
      "barnaby",
    ],
  ])("matches %s", (_, row, id) => {
    expect(match(row)).toBe(id);
  });

  it.each([
    [{}, "This number has 4 printings and the file doesn’t say which one."],
    [
      { printing: "Parallel" },
      "This number has 2 Parallel printings and the file doesn’t say which set.",
    ],
    [
      { printing: "Manga", set: "TS01" },
      "This number has no “Manga” printing. We know Regular, Parallel and Alternate Art.",
    ],
    [
      { cardNumber: "TS02-001", set: "TS01" },
      "We don’t know a printing of this number in Sample Set: Lantern Sea.",
    ],
    [
      { name: "Mira Saltwind" },
      "This number is Tobin Reed, not Mira Saltwind.",
    ],
    [
      { cardNumber: "TS1-2" },
      "No card has this number. Did you mean TS01-002?",
    ],
    [{ cardNumber: "TS09-009" }, "No card has this number."],
    [{ cardNumber: "?" }, "No card has this number."],
  ])("says why %j isn't matched", (row, reason) => {
    expect(match(row)).toBe(reason);
  });
});

it.each([
  ["OP1-25", "OP01-025"],
  ["op01025", "OP01-025"],
  ["OP01–025", "OP01-025"],
  ["OP 10-001", "OP10-001"],
  ["P-1", "P-001"],
  ["P001", "P-001"],
  ["OP01-025", "OP01-025"],
  ["25", undefined],
])("writes the number %s the usual way", (text, usual) => {
  expect(usualCardNumber(text)).toBe(usual);
});

describe("what the API takes", () => {
  const fingerprint = "a".repeat(64);
  const purchase = {
    printingId: "barnaby",
    quantity: 1,
    costCents: null,
    purchasedOn: "2026-01-01",
  };
  const purchases = (length: number) => Array.from({ length }, () => purchase);

  it("limits the rows of one file", () => {
    const isValid = (count: number) =>
      newImport.safeParse({ fingerprint, purchases: purchases(count) }).success;
    expect([0, 1, 2000, 2001].map(isValid)).toEqual([false, true, true, false]);
    const rows = Array.from({ length: 2001 }, () => ({
      row: 1,
      cardNumber: "x",
    }));
    expect(importPreview.safeParse({ fingerprint, rows }).success).toBe(false);
  });

  it("checks every purchase, and asks before a second import", () => {
    expect(
      newImport.parse({ fingerprint, purchases: purchases(1) }),
    ).toMatchObject({
      knownImportAt: null,
      purchases: [{ condition: "near_mint" }],
    });
    expect(
      newImport.safeParse({
        fingerprint,
        purchases: [purchase, { ...purchase, quantity: 0 }],
      }).success,
    ).toBe(false);
    expect(
      newImport.safeParse({ fingerprint: "x", purchases: purchases(1) })
        .success,
    ).toBe(false);
  });
});
