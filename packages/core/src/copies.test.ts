import { describe, expect, it } from "vitest";
import { copiesFirstSold, resellCopies, sellCopies } from "./copies";

const lots = [
  { purchaseId: "feb", quantity: 2 },
  { purchaseId: "mar", quantity: 2 },
  { purchaseId: "jun", quantity: 1 },
];

describe("choosing the copies for a sale", () => {
  it("sells the oldest first", () => {
    expect(sellCopies(lots, 3)).toEqual([
      { purchaseId: "feb", quantity: 2 },
      { purchaseId: "mar", quantity: 1 },
    ]);
  });

  it("starts with the ones the collector picks, then the oldest", () => {
    expect(sellCopies(lots, 2, "jun")).toEqual([
      { purchaseId: "jun", quantity: 1 },
      { purchaseId: "feb", quantity: 1 },
    ]);
  });

  it("refuses to sell more than are owned", () => {
    expect(sellCopies(lots, 5)).toHaveLength(3);
    expect(sellCopies(lots, 6)).toBeUndefined();
    expect(sellCopies([], 1)).toBeUndefined();
  });

  it("keeps what else is known about each copy", () => {
    expect(
      sellCopies([{ purchaseId: "a", quantity: 4, costCents: 500 }], 1),
    ).toEqual([{ purchaseId: "a", quantity: 1, costCents: 500 }]);
  });
});

describe("changing a sale", () => {
  it("knows which copies were sold first", () => {
    for (const { purchaseId } of lots) {
      const sold = sellCopies(lots, 2, purchaseId)!;
      expect(copiesFirstSold(lots, sold)).toBe(purchaseId);
    }
  });

  it("calls it oldest first when several picks give the same copies", () => {
    expect(copiesFirstSold(lots, sellCopies(lots, 5, "jun")!)).toBe("feb");
  });

  it("keeps the same copies after an older purchase is added", () => {
    const sold = sellCopies(lots, 3)!;
    const withOlder = [{ purchaseId: "jan", quantity: 1 }, ...lots];
    const first = copiesFirstSold(withOlder, sold);

    expect(resellCopies(withOlder, sold, 3, first)).toEqual(sold);
    expect(resellCopies(withOlder, sold, 3)).toEqual(sold);
    // Asking for something else picks again.
    expect(resellCopies(withOlder, sold, 3, "jan")).toEqual(
      sellCopies(withOlder, 3),
    );
    expect(resellCopies(withOlder, sold, 1, first)).toEqual(
      sellCopies(withOlder, 1, first),
    );
    expect(resellCopies(withOlder, sold, 1)).toEqual(
      sellCopies(withOlder, 1, first),
    );
  });
});
