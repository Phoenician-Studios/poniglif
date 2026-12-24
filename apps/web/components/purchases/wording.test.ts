import { expect, it } from "vitest";
import { purchaseNote, purchaseTitle } from "./wording";

it("says how many copies and what they cost", () => {
  expect(purchaseTitle({ quantity: 2, costCents: 3800 })).toBe(
    "2 copies at $38.00",
  );
  expect(purchaseTitle({ quantity: 1, costCents: 0 })).toBe("1 copy, free");
  expect(purchaseTitle({ quantity: 4, costCents: null })).toBe(
    "4 copies, Cost unknown",
  );
});

it("mentions sold copies, and a condition that isn't Near Mint", () => {
  const purchase = {
    quantity: 3,
    remainingQuantity: 3,
    purchasedOn: "2026-03-03",
    condition: "near_mint",
  } as const;

  expect(purchaseNote(purchase)).toBe("Mar 3, 2026");
  expect(
    purchaseNote({ ...purchase, remainingQuantity: 1, condition: "damaged" }),
  ).toBe("Mar 3, 2026. 2 since sold. Damaged");
});
