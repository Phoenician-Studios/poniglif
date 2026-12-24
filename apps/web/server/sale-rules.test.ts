import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { errorsIn } from "./purchase-rules";
import { errorsFromCopies, newSale, readSaleForm } from "./sale-rules";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T18:00:00Z"), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const valid = {
  printingId: "tobin-regular",
  quantity: 3,
  priceCents: 1000,
  feeCents: 300,
  soldOn: "2026-12-24",
};

describe("the rules for a sale", () => {
  it("has no fees and starts with the oldest copy, unless it says so", () => {
    expect(newSale.parse({ ...valid, feeCents: undefined })).toEqual({
      ...valid,
      feeCents: 0,
    });
  });

  it.each([
    [{ quantity: 0 }, "quantity"],
    [{ priceCents: -1 }, "priceCents"],
    [{ priceCents: undefined }, "priceCents"],
    [{ feeCents: 0.5 }, "feeCents"],
    [{ feeCents: null }, "feeCents"],
    [{ soldOn: "2026-12-26" }, "soldOn"],
    [{ firstPurchaseId: "" }, "firstPurchaseId"],
    [{ printingId: undefined }, "printingId"],
  ])("refuses %j", (changes, field) => {
    const { error } = newSale.safeParse({ ...valid, ...changes });
    expect(error && Object.keys(errorsIn(error))).toEqual([field]);
  });
});

describe("the sale form", () => {
  const read = (fields: Record<string, string>) => {
    const form = new FormData();
    const all = {
      quantity: "1",
      soldOn: "2026-12-23",
      firstPurchaseId: "first",
      priceCents: "56.00",
      feeCents: "6.4",
      today: "2026-12-24",
      ...fields,
    };
    Object.entries(all).forEach(([name, value]) => form.set(name, value));
    return readSaleForm(form);
  };

  it("gives what the API takes", () => {
    expect(read({})).toEqual({
      details: {
        quantity: 1,
        soldOn: "2026-12-23",
        firstPurchaseId: "first",
        priceCents: 5600,
        feeCents: 640,
      },
    });
  });

  it("names every problem at once", () => {
    expect(
      read({ quantity: "1.5", soldOn: "", priceCents: "", feeCents: "" }),
    ).toEqual({
      errors: {
        quantity: "Enter a whole number of 1 or more.",
        soldOn: "Choose a date.",
        priceCents: "Enter the price, or 0.",
        feeCents: "Enter the fees, or 0.",
      },
    });
    expect(
      read({ soldOn: "2026-12-25", priceCents: "-1", feeCents: "abc" }),
    ).toEqual({
      errors: {
        soldOn: "The date can’t be in the future.",
        priceCents: "This can’t be negative.",
        feeCents: "Enter an amount like 12.50.",
      },
    });
  });
});

describe("copies that don't allow a sale", () => {
  it("explains it next to the field to change", () => {
    const tooMany = { outcome: "not-enough", ownedQuantity: 2 } as const;
    expect(errorsFromCopies(tooMany, 3)).toEqual({
      quantity: "You own 2 copies, so you can’t sell 3.",
    });
    expect(errorsFromCopies(tooMany, 3, true)).toEqual({
      quantity: "You had 2 copies, so you can’t sell 3.",
    });
    expect(
      errorsFromCopies(
        { outcome: "before-purchase", purchasedOn: "2026-06-18" },
        1,
      ),
    ).toEqual({
      soldOn:
        "You bought a copy in this sale on Jun 18, 2026, so it can’t be sold before that.",
    });
    expect(
      Object.keys(errorsFromCopies({ outcome: "no-such-copies" }, 1)),
    ).toEqual(["firstPurchaseId"]);
  });
});
