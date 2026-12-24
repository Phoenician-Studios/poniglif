import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  errorsFromSales,
  errorsIn,
  newPurchase,
  readPurchaseForm,
} from "./purchase-rules";

beforeEach(() => {
  vi.useFakeTimers({ now: new Date("2026-12-24T18:00:00Z"), toFake: ["Date"] });
});

afterEach(() => {
  vi.useRealTimers();
});

const valid = {
  printingId: "tobin-regular",
  quantity: 2,
  costCents: 3800,
  purchasedOn: "2026-12-24",
  condition: "damaged",
};

const errorsFor = (changes: object) => {
  const { error } = newPurchase.safeParse({ ...valid, ...changes });
  return error ? errorsIn(error) : {};
};

describe("the rules for a purchase", () => {
  it("accepts a gift, a pull and an unknown cost", () => {
    expect(errorsFor({})).toEqual({});
    expect(errorsFor({ costCents: 0 })).toEqual({});
    expect(errorsFor({ costCents: null })).toEqual({});
  });

  it("starts the condition at Near Mint", () => {
    const parsed = newPurchase.parse({ ...valid, condition: undefined });
    expect(parsed.condition).toBe("near_mint");
  });

  it.each([
    [{ quantity: 0 }, "quantity"],
    [{ quantity: 1.5 }, "quantity"],
    [{ quantity: "2" }, "quantity"],
    [{ quantity: 10_001 }, "quantity"],
    [{ costCents: -1 }, "costCents"],
    [{ costCents: 10.5 }, "costCents"],
    [{ costCents: undefined }, "costCents"],
    [{ purchasedOn: "2026-02-30" }, "purchasedOn"],
    [{ purchasedOn: "12/24/2026" }, "purchasedOn"],
    [{ condition: "mint" }, "condition"],
    [{ printingId: "" }, "printingId"],
  ])("refuses %j", (changes, field) => {
    expect(Object.keys(errorsFor(changes))).toEqual([field]);
  });

  it("refuses a date only once it's in the future everywhere", () => {
    expect(errorsFor({ purchasedOn: "2026-12-25" })).toEqual({});
    expect(errorsFor({ purchasedOn: "2026-12-26" })).toEqual({
      purchasedOn: "The date can’t be in the future.",
    });
  });
});

describe("the form", () => {
  const read = (fields: Record<string, string>) => {
    const form = new FormData();
    const all = {
      quantity: "2",
      costKind: "paid",
      costCents: "38.00",
      purchasedOn: "2026-12-24",
      condition: "near_mint",
      today: "2026-12-24",
      ...fields,
    };
    Object.entries(all).forEach(([name, value]) => form.set(name, value));
    return readPurchaseForm(form);
  };

  it("gives what the API takes", () => {
    expect(read({})).toEqual({
      details: {
        quantity: 2,
        costCents: 3800,
        purchasedOn: "2026-12-24",
        condition: "near_mint",
      },
    });
    expect(read({ costKind: "free" })).toMatchObject({
      details: { costCents: 0 },
    });
    expect(read({ costKind: "unknown", costCents: "junk" })).toMatchObject({
      details: { costCents: null },
    });
  });

  it("names every problem at once", () => {
    expect(
      read({ quantity: "", costCents: "", purchasedOn: "2026-12-25" }),
    ).toEqual({
      errors: {
        quantity: "Enter a whole number of 1 or more.",
        costCents: "Enter a price, or choose “I don’t know”.",
        purchasedOn: "The date can’t be in the future.",
      },
    });
    expect(read({ purchasedOn: "" })).toEqual({
      errors: { purchasedOn: "Choose a date." },
    });
    expect(read({ costCents: "-5" })).toEqual({
      errors: { costCents: "The price can’t be negative." },
    });
    expect(read({ costCents: "12.505" })).toEqual({
      errors: { costCents: "Enter an amount like 12.50." },
    });
  });

  it("can be short: just the copies, and the cost if it's known", () => {
    const short = new FormData();
    short.set("quantity", "1");
    short.set("costCents", "");
    short.set("today", "2026-12-23");

    expect(readPurchaseForm(short)).toEqual({
      details: {
        quantity: 1,
        costCents: null,
        purchasedOn: "2026-12-23",
        condition: "near_mint",
      },
    });
  });
});

describe("copies already sold", () => {
  it("explains the limit next to the field that broke it", () => {
    expect(
      errorsFromSales({ outcome: "fewer-than-sold", soldQuantity: 1 }),
    ).toEqual({
      quantity:
        "You’ve already sold 1 copy from this Purchase, so it can’t go below 1.",
    });
    expect(
      errorsFromSales({ outcome: "after-sale", firstSoldOn: "2026-12-01" }),
    ).toEqual({
      purchasedOn:
        "You sold a copy on Dec 1, 2026, so it can’t be later than that.",
    });
  });
});
