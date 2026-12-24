import { saleProfitOf } from "@poniglif/core";
import { expect, it } from "vitest";
import {
  leftOutTexts,
  profitSteps,
  realizedText,
  removalText,
  saleNote,
  saleTitle,
  soldOutText,
} from "./wording";

const sale = {
  quantity: 1,
  priceCents: 5500,
  feeCents: 620,
  soldOn: "2026-12-01",
};

it("says what was sold, and what it made", () => {
  expect(saleTitle(sale)).toBe("1 copy at $55.00");
  expect(saleNote(sale)).toBe("Dec 1, 2026. Fees $6.20");
  expect(saleNote({ ...sale, feeCents: 0 })).toBe("Dec 1, 2026. No fees");
  expect(realizedText(1080)).toBe("+$10.80 realized");
  expect(realizedText(null)).toBe("No Cost yet");
});

it("says which copies the profit leaves out", () => {
  const known = { quantity: 1, costCents: 3800 };
  const unknown = { quantity: 1, costCents: null };

  expect(
    profitSteps(
      saleProfitOf({ ...sale, quantity: 2, copies: [known, unknown] }),
    ),
  ).toBe(
    "$55.00 sale − $3.10 fees − $38.00 Cost. 1 copy has no Cost, so it’s left out.",
  );
  expect(profitSteps(saleProfitOf({ ...sale, copies: [unknown] }))).toBe(
    "1 copy has no Cost, so it’s left out.",
  );
});

it("says which copies the totals leave out", () => {
  const texts = (noCost: number, noPrice: number, soldWithoutCost: number) =>
    leftOutTexts(
      {
        profitCents: 0,
        copiesWithoutCost: noCost,
        copiesWithoutPrice: noPrice,
      },
      { profitCents: 0, copiesWithoutCost: soldWithoutCost },
    );

  expect(texts(0, 0, 0)).toEqual([]);
  expect(texts(1, 1, 0)).toEqual([
    "2 copies are left out of unrealized profit: 1 with no Cost and 1 with no price.",
  ]);
  expect(texts(1, 0, 3)).toEqual([
    "1 copy with no Cost is left out of unrealized profit.",
    "3 copies you sold with no Cost are left out of realized profit.",
  ]);
  expect(texts(0, 4, 0)).toEqual([
    "4 copies with no price are left out of unrealized profit.",
  ]);
});

it("says what selling everything made", () => {
  expect(soldOutText({ profitCents: 375, copiesWithoutCost: 0 })).toBe(
    "Your realized profit is +$3.75.",
  );
  expect(soldOutText({ profitCents: -250, copiesWithoutCost: 1 })).toBe(
    "Your realized profit is −$2.50. 1 copy you sold with no Cost is left out of realized profit.",
  );
  expect(soldOutText({ profitCents: null, copiesWithoutCost: 2 })).toContain(
    "isn’t known",
  );
});

it("says what removing a sale does", () => {
  expect(removalText(1, 1080)).toBe(
    "The copy goes back into your collection, and $10.80 comes off your realized profit.",
  );
  expect(removalText(3, -250)).toBe(
    "The 3 copies go back into your collection, and its $2.50 loss no longer counts.",
  );
  expect(removalText(1, null)).toBe("The copy goes back into your collection.");
});
