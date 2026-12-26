import { describe, expect, it } from "vitest";
import {
  type MatchableCard,
  type SaleToMatch,
  cardNumbersIn,
  matchSale,
} from "./sale-matching";

// Made-up cards, sellers' titles and prices. The ways of writing are real.
const printing = (
  id: string,
  variant: string,
  referenceCents: number | null,
  setCode = "TS01",
  setName = "Lantern Sea",
) => ({ id, variant, setCode, setName, referenceCents });

const card: MatchableCard = {
  number: "TS01-002",
  name: "Tobin.D.Reed",
  printings: [
    printing("regular", "Regular", 2000),
    printing("alternate", "Alternate Art", 14000),
    printing("manga", "Alternate Art, Manga", 150000),
    printing("wanted", "Wanted Poster", 50000, "TS09", "Teapot Isles"),
    printing("special", "SP", 90000, "TS11", "Paper Moon"),
    printing("reprint", "Reprint", 1900, "PRB01", "Premium Booster -The Best-"),
    printing(
      "prb-alternate",
      "Alternate Art",
      30000,
      "PRB01",
      "Premium Booster -The Best-",
    ),
    printing(
      "second-year",
      "English Version 2nd Anniversary Set",
      7000,
      "PROMO",
      "Sample Promotion Cards",
    ),
    printing(
      "regional-winner",
      "Offline Regional 2024, Winner",
      26000,
      "PROMO",
      "Sample Promotion Cards",
    ),
  ],
};

const sell = (
  title: string,
  dollars: number,
  sale: Partial<SaleToMatch> = {},
  on = card,
) => {
  const match = matchSale(
    { title, priceCents: Math.round(dollars * 100), ...sale },
    on,
  );
  return match.outcome === "matched" ? match.printingId : match.reason;
};

describe("a sale's card number", () => {
  it.each([
    ["Tobin Reed TS01-002 SR", ["TS01-002"]],
    ["TOBIN ts01 002 near mint", ["TS01-002"]],
    ["Tobin Reed TS01002", ["TS01-002"]],
    ["Tobin (TS01-002) (TS01-002)", ["TS01-002"]],
    ["TS01-002 + TS02-001", ["TS01-002", "TS02-001"]],
    ["Mira P-001 promo", ["P-001"]],
    ["Tobin Reed TS01  -  002", ["TS01-002"]],
    ["Tobin Reed 2024 7000 power", []],
  ])("is found in %s", (title, numbers) => {
    expect(cardNumbersIn(title)).toEqual(numbers);
  });
});

describe("a sale that names one printing at a price that fits", () => {
  it.each([
    ["Tobin D. Reed TS01-002 SEC Lantern Sea NM", 18, "regular"],
    ["TOBIN REED ts01-002 english", 35, "regular"],
    ["Tobin.D.Reed (002) (Alternate Art) TS01-002", 120, "alternate"],
    ["Tobin Reed TS01-002 Alt Art Foil", 160, "alternate"],
    ["Tobin Reed TS01-002 Full Art", 150, "alternate"],
    ["Tobin Reed TS01-002 manga alt art", 1400, "manga"],
    ["Tobin Reed TS01-002 Manga", 1600, "manga"],
    ["Tobin Reed WANTED SP TS01-002", 480, "wanted"],
    ["Tobin Reed TS01-002 SP Paper Moon", 1000, "special"],
    ["Tobin Reed TS01-002 reprint", 17, "reprint"],
    ["Tobin Reed TS01-002 Alt Art PRB-01", 310, "prb-alternate"],
    ["Tobin Reed 2nd Anniversary TS01-002", 65, "second-year"],
    ["Tobin Reed Regional Winner promo TS01-002", 250, "regional-winner"],
  ])("matches %s at $%d", (title, dollars, printingId) => {
    expect(sell(title, dollars)).toBe(printingId);
  });
});

describe("a sale that doesn't fit exactly one printing is set aside", () => {
  it("when the seller calls the regular card Alt Art", () => {
    expect(sell("Tobin Reed TS01-002 Alt Art", 18)).toBe("price-differs");
  });

  it("when the title leaves out that it's a dearer version", () => {
    expect(sell("Tobin Reed TS01-002", 140)).toBe("price-differs");
  });

  it("when another version the title allows fits the price better", () => {
    // Within twice the $900 of the SP, but closer to the wanted poster's $500.
    expect(sell("Tobin Reed TS01-002 SP", 550)).toBe("price-differs");
  });

  it("when the title names a version we don't have", () => {
    expect(sell("Tobin Reed TS01-002 3rd Anniversary", 20)).toBe(
      "unknown-version",
    );
    expect(sell("Tobin Reed TS01-002 OP13", 20)).toBe("unknown-version");
    expect(sell("Tobin Reed TS01-002 signed", 20)).toBe("unknown-version");
  });

  it("when two printings have the same name", () => {
    const twice = {
      ...card,
      printings: [
        printing("one", "Winner", 2000),
        printing("other", "Winner", 9000),
      ],
    };
    expect(sell("Tobin Reed TS01-002 winner", 20, {}, twice)).toBe(
      "several-printings",
    );
  });

  it("when there's no price to compare with", () => {
    const unpriced = (id: string): MatchableCard => ({
      ...card,
      printings: card.printings.map((each) =>
        each.id === id ? { ...each, referenceCents: null } : each,
      ),
    });
    expect(sell("Tobin Reed TS01-002", 20, {}, unpriced("regular"))).toBe(
      "no-reference-price",
    );
    // Without the regular card's price, this could be one called Alt Art.
    expect(
      sell("Tobin Reed TS01-002 Alt Art", 140, {}, unpriced("regular")),
    ).toBe("no-reference-price");
    expect(sell("Tobin Reed TS01-002", 20, {}, unpriced("manga"))).toBe(
      "regular",
    );
  });

  it("when the title has no card number, or another card's name", () => {
    expect(sell("Tobin Reed secret rare", 20)).toBe("no-card-number");
    expect(sell("Old Barnaby TS01-002", 20)).toBe("name-differs");
  });
});

describe("versions with nearly the same name or price", () => {
  it("tells a Parallel from an Alternate Art by the word used", () => {
    const both = {
      ...card,
      printings: [
        printing("regular", "Regular", 2000),
        printing("parallel", "Parallel", 9000),
        printing("alternate", "Alternate Art", 9500),
      ],
    };
    expect(sell("Tobin Reed TS01-002 parallel", 92, {}, both)).toBe("parallel");
    expect(sell("Tobin Reed TS01-002 alternate art", 92, {}, both)).toBe(
      "alternate",
    );
    expect(sell("Tobin Reed TS01-002 AA", 92, {}, both)).toBe(
      "several-printings",
    );
  });

  it("goes by the title when prices are too close to tell", () => {
    expect(sell("Tobin Reed TS01-002", 19)).toBe("regular");
  });

  it("allows for sellers who ask a dollar or two for a cheap card", () => {
    const cheap = {
      ...card,
      printings: [
        printing("regular", "Regular", 20),
        printing("alternate", "Alternate Art", 900),
      ],
    };
    expect(sell("Tobin Reed TS01-002", 1.5, {}, cheap)).toBe("regular");
    expect(sell("Tobin Reed TS01-002", 5, {}, cheap)).toBe("price-differs");
  });

  it("takes a card's only printing without a reference price", () => {
    const only = { ...card, printings: [printing("only", "Regular", null)] };
    expect(sell("Tobin Reed TS01-002", 20, {}, only)).toBe("only");
    expect(sell("Tobin Reed TS01-002 manga", 20, {}, only)).toBe(
      "unknown-version",
    );
  });

  it("doesn't mistake a word in the card's own name for a version", () => {
    const gold: MatchableCard = {
      number: "TS01-009",
      name: "Special Gold Lantern",
      printings: [printing("regular", "Regular", 2000, "TS01")],
    };
    expect(sell("Special Gold Lantern TS01-009", 20, {}, gold)).toBe("regular");
  });
});

describe("sales we don't track are left out", () => {
  it.each([
    ["PSA 10 Tobin Reed TS01-002", "graded"],
    ["Tobin Reed TS01-002 BGS Gem Mint 9.5", "graded"],
    ["Tobin Reed TS01-002 Grade 10", "graded"],
    ["Tobin Reed TS01-002 Japanese", "not-english"],
    ["Tobin Reed TS01-002 JP NM", "not-english"],
    ["Tobin Reed TS01-002 Korean", "not-english"],
    ["Tobin Reed TS01-002 🇯🇵", "not-english"],
    ["Tobin Reed TS01-002 日本", "not-english"],
    ["Tobin Reed TS01-002 playset", "lot"],
    ["4x Tobin Reed TS01-002", "lot"],
    ["Tobin Reed TS01-002 x4", "lot"],
    ["Tobin TS01-002 Mira TS01-001", "lot"],
    ["Tobin Reed TS01-002 PROXYYY", "not-a-card"],
    ["Tobin Reed TS01-002 manga phone case", "not-a-card"],
    ["Tobin Reed TS01-003", "other-card"],
  ])("%s", (title, reason) => {
    expect(sell(title, 20)).toBe(reason);
  });

  it("also when only the provider says so", () => {
    const title = "Tobin Reed TS01-002";
    expect(sell(title, 20, { isGraded: true })).toBe("graded");
    expect(sell(title, 20, { language: "ja" })).toBe("not-english");
    expect(sell(title, 20, { language: "en" })).toBe("regular");
    expect(sell(title, 20, { isLot: true })).toBe("lot");
  });

  it("but one copy, or a card named Ace, isn't a lot or graded", () => {
    expect(sell("1x Tobin Reed TS01-002", 20)).toBe("regular");
    const ace = { ...card, name: "Portside Ace" };
    expect(sell("Portside Ace TS01-002 5 cost", 20, {}, ace)).toBe("regular");
  });
});
