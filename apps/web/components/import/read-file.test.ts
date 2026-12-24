import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readImportFile } from "./read-file";

const TODAY = "2026-12-24";
const TEMPLATE = readFileSync(
  new URL("../../public/poniglif-import-template.csv", import.meta.url),
  "utf8",
).trim();
// Made-up cards. The column names are the ones other tools say Collectr uses.
const COLLECTR =
  "Portfolio Name,Category,Set,Product Name,Card Number,Rarity,Variance,Grade,Card Condition,Average Cost Paid,Quantity,Market Price (As of 2026-12-24),Price Override,Watchlist,Date Added,Notes";

const read = (...lines: string[]) => {
  const file = readImportFile(lines.join("\r\n"), TODAY);
  if (file.error !== undefined) throw new Error(file.error);
  return file;
};
const errorOf = (text: string) => readImportFile(text, TODAY).error;

const collectr = ({
  category = "One Piece",
  set = "Sample Set: Lantern Sea",
  name = "Tobin Reed (002) (Parallel)",
  number = "TS01-002",
  variance = "Foil",
  grade = "Ungraded",
  condition = "Near Mint",
  cost = "24.5",
  watchlist = "false",
  date = "2026-06-02",
} = {}) =>
  `Main,${category},${set},${name},${number},SR,${variance},${grade},${condition},${cost},2,30.10,,${watchlist},${date},"Bought, traded"`;

describe("our own template", () => {
  it("gives every detail of a row", () => {
    expect(read(TEMPLATE, "ts01-002,Parallel,4,$6.00,2026-09-30").rows).toEqual(
      [
        {
          row: 2,
          cardNumber: "TS01-002",
          name: "",
          printing: "Parallel",
          set: "",
          quantity: 4,
          costCents: 600,
          purchasedOn: "2026-09-30",
          condition: "near_mint",
        },
      ],
    );
  });

  it("tells an unknown Cost and date from a free card", () => {
    expect(
      read(TEMPLATE, "TS01-002,Regular,1,,", "TS01-002,Regular,1,0,").rows,
    ).toMatchObject([{ costCents: null, purchasedOn: null }, { costCents: 0 }]);
  });

  it("reads the dates spreadsheets write", () => {
    const dates = ["2026-6-2", "6/2/2026", "6/2/26", '"June 2, 2026"'];
    const { rows } = read(TEMPLATE, ...dates.map((date) => `A,,1,,${date}`));
    expect(rows.map(({ purchasedOn }) => purchasedOn)).toEqual(
      dates.map(() => "2026-06-02"),
    );
  });

  it("says what's wrong with a row, and counts rows like a spreadsheet", () => {
    expect(
      read(
        TEMPLATE,
        "",
        ",Regular,1,,",
        "TS01-002,Regular,1.5,€5,31/12/2025",
        "TS01-002,Regular,,-1,2026-12-25",
      ).problems,
    ).toEqual([
      {
        row: 3,
        cardNumber: "",
        name: "",
        reason: "This row has no card number.",
      },
      {
        row: 4,
        cardNumber: "TS01-002",
        name: "",
        reason:
          "“1.5” isn’t a number of copies. Use a whole number of 1 or more. The Cost “€5” isn’t an amount in US dollars, like 12.50. We can’t read the date “31/12/2025”. Write it like 2026-06-30.",
      },
      {
        row: 5,
        cardNumber: "TS01-002",
        name: "",
        reason:
          "The number of copies is missing. The Cost “-1” isn’t an amount in US dollars, like 12.50. The date Dec 25, 2026 is in the future.",
      },
    ]);
  });

  it("takes other columns too, in any order", () => {
    expect(
      read(
        "Qty;Set;Condition;Card Number;Cost",
        '3;TS02;LP;TS01-002;"1,250.00"',
        "1;;Near Mint Foil;TS01-002;",
        "1;;Chewed;TS01-002;",
      ),
    ).toMatchObject({
      rows: [
        {
          quantity: 3,
          set: "TS02",
          condition: "lightly_played",
          costCents: 125_000,
        },
        { condition: "near_mint" },
      ],
      problems: [{ reason: "We don’t know the condition “Chewed”." }],
    });
  });
});

describe("a Collectr export", () => {
  it("finds the printing in the card's name", () => {
    expect(read(COLLECTR, collectr()).rows).toEqual([
      {
        row: 2,
        cardNumber: "TS01-002",
        name: "Tobin Reed",
        printing: "Parallel",
        set: "Sample Set: Lantern Sea",
        quantity: 2,
        costCents: 2450,
        purchasedOn: "2026-06-02",
        condition: "near_mint",
      },
    ]);
  });

  it("doesn't take a finish such as Foil for a printing", () => {
    const { rows } = read(
      COLLECTR,
      collectr({ name: "Tobin Reed" }),
      collectr({ name: "Tobin Reed", variance: "Parallel" }),
    );
    expect(rows.map(({ printing }) => printing)).toEqual(["", "Parallel"]);
  });

  it("leaves a missing or zero Cost unknown, and rounds an average", () => {
    const { rows } = read(
      COLLECTR,
      ...["", "0", "0.00", "5.3333333"].map((cost) => collectr({ cost })),
    );
    expect(rows.map(({ costCents }) => costCents)).toEqual([
      null,
      null,
      null,
      533,
    ]);
  });

  it("skips and counts what we don't track", () => {
    expect(
      read(
        COLLECTR,
        collectr({ category: "Pokemon" }),
        collectr({ category: "Magic: The Gathering" }),
        collectr({ grade: "PSA 10" }),
        collectr({ grade: "9.5" }),
        collectr({ condition: "BGS 9" }),
        collectr({ category: "One Piece Japanese" }),
        collectr({ set: "Lantern Sea (JP)" }),
        collectr({ watchlist: "TRUE" }),
        collectr(),
      ),
    ).toMatchObject({
      skipped: { game: 2, graded: 3, japanese: 2, watched: 1 },
      rows: [{ row: 10 }],
      problems: [],
    });
  });

  it("goes by the language when there is one", () => {
    expect(
      read(
        "Card number,Copies,Language",
        "TS01-002,1,JP",
        "TS01-002,1,French",
        "TS01-002,1,English",
      ),
    ).toMatchObject({
      skipped: { japanese: 1, language: 1 },
      rows: [{ row: 4 }],
    });
  });
});

describe("a file we can't use", () => {
  it.each([
    [
      "Name,Copies\nTobin,1",
      "This file has no “Card number” column. Start from our template or a Collectr export.",
    ],
    [
      "Card number\nTS01-002",
      "This file has no “Copies” or “Quantity” column. Start from our template or a Collectr export.",
    ],
    [TEMPLATE, "This file has no cards in it, only the column names."],
    [
      `${TEMPLATE}\nTS01-002,"Regular,1,,`,
      "Row 2 has a quotation mark that never closes. Fix it and try again.",
    ],
  ])("explains the problem with %j", (text, error) => {
    expect(errorOf(text)).toBe(error);
  });
});
