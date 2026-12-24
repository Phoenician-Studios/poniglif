import { saleProfitOf } from "@poniglif/core";
import { expect, it } from "vitest";
import {
  profitSteps,
  realizedText,
  removalText,
  saleNote,
  saleTitle,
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

it("says what removing a sale does", () => {
  expect(removalText(1, 1080)).toBe(
    "The copy goes back into your collection, and $10.80 comes off your realized profit.",
  );
  expect(removalText(3, -250)).toBe(
    "The 3 copies go back into your collection, and its $2.50 loss no longer counts.",
  );
  expect(removalText(1, null)).toBe("The copy goes back into your collection.");
});
