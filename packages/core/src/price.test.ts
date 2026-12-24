import { describe, expect, it } from "vitest";
import { addDays, daysBetween } from "./dates";
import { priceOn, SALES_NEEDED, summarizePrice } from "./price";

const TODAY = "2026-12-24";

const sale = (dollars: number, daysAgo = 1) => ({
  priceCents: dollars * 100,
  soldOn: addDays(TODAY, -daysAgo),
});

const priceOf = (...dollars: number[]) => {
  const price = priceOn(
    dollars.map((amount) => sale(amount)),
    TODAY,
  );
  return (
    price && {
      dollars: price.priceCents / 100,
      isLowData: price.isLowData,
      leftOut: price.leftOut.map(({ priceCents }) => priceCents / 100),
    }
  );
};

describe("the price rule", () => {
  it("leaves out a sale far from the usual price", () => {
    expect(priceOf(10, 12, 14, 40)).toEqual({
      dollars: 12,
      isLowData: false,
      leftOut: [40],
    });
  });

  it("keeps a sale exactly 50% away", () => {
    expect(priceOf(10, 20, 30)).toEqual({
      dollars: 20,
      isLowData: false,
      leftOut: [],
    });
  });

  it.each([
    [[8], 8],
    [[2, 10], 6],
  ])("keeps all of %j and marks it low data", (dollars, expected) => {
    expect(priceOf(...dollars)).toEqual({
      dollars: expected,
      isLowData: true,
      leftOut: [],
    });
  });

  it("keeps every sale when all would be left out", () => {
    expect(priceOf(10, 10, 40, 40)).toEqual({
      dollars: 25,
      isLowData: true,
      leftOut: [],
    });
  });

  it("marks it low data when fewer than three sales are left", () => {
    expect(priceOf(10, 10, 40)).toEqual({
      dollars: 10,
      isLowData: true,
      leftOut: [40],
    });
  });

  it("has no price without a sale in the last 30 days", () => {
    expect(priceOn([], TODAY)).toBeUndefined();
    expect(priceOn([sale(10, 31)], TODAY)).toBeUndefined();
  });

  it("ignores sales older than 30 days, and ones after the day asked for", () => {
    const sales = [sale(10, 0), sale(12, 15), sale(14, 30)];

    const price = priceOn([...sales, sale(9, 31), sale(9, -1)], TODAY);

    expect(price?.priceCents).toBe(1200);
    expect(price?.counted).toEqual(sales);
  });

  it("rounds to whole cents", () => {
    const cents = [100, 100, 101].map((priceCents) => ({
      priceCents,
      soldOn: TODAY,
    }));
    expect(priceOn(cents, TODAY)?.priceCents).toBe(100);
  });
});

describe("the price summary", () => {
  it("marks the sales that were left out, newest first", () => {
    const { price, sales } = summarizePrice(
      [sale(10, 21), sale(40, 2), sale(12, 12), sale(14, 5), sale(7, 50)],
      TODAY,
    );

    expect(price).toEqual({
      priceCents: 1200,
      isLowData: false,
      saleCount: 3,
      isCurrent: true,
      date: TODAY,
    });
    expect(
      sales.map(({ priceCents, isLeftOut }) => [priceCents / 100, isLeftOut]),
    ).toEqual([
      [40, true],
      [14, false],
      [12, false],
      [10, false],
      [7, false],
    ]);
  });

  it("still marks an old sale that was left out back then", () => {
    const { sales } = summarizePrice(
      [sale(10, 60), sale(11, 58), sale(12, 57), sale(90, 55)],
      TODAY,
    );

    expect(sales.map(({ isLeftOut }) => isLeftOut)).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  it("falls back to the last known price, from the day of the last sale", () => {
    const { price } = summarizePrice(
      [sale(3, 100), sale(4, 64), sale(5, 41)],
      TODAY,
    );

    expect(price).toEqual({
      priceCents: 450,
      isLowData: true,
      saleCount: 2,
      isCurrent: false,
      date: addDays(TODAY, -41),
    });
  });

  it("has no price when it has never sold", () => {
    const { price, sales, history } = summarizePrice([], TODAY);

    expect(price).toBeNull();
    expect(sales).toEqual([]);
    expect(history.every(({ priceCents }) => priceCents === null)).toBe(true);
  });

  it("gives the price on each of the last 90 days", () => {
    const { history } = summarizePrice([sale(5, 50), sale(9, 3)], TODAY);
    const onDay = (daysAgo: number) => history.at(-1 - daysAgo);

    expect(history).toHaveLength(91);
    expect(history[0]?.date).toBe("2026-09-25");
    expect(onDay(51)?.priceCents).toBeNull();
    expect(onDay(50)?.priceCents).toBe(500);
    expect(onDay(20)?.priceCents).toBe(500);
    expect(onDay(19)?.priceCents).toBeNull();
    expect(onDay(0)).toEqual({ date: TODAY, priceCents: 900 });
  });

  it("compares the oldest sales listed with older ones it doesn't list", () => {
    const { sales } = summarizePrice(
      [sale(10, 130), sale(10, 129), sale(10, 128), sale(40, 120), sale(9, 1)],
      TODAY,
    );

    expect(sales).toEqual([
      { ...sale(9, 1), isLeftOut: false },
      { ...sale(40, 120), isLeftOut: true },
    ]);
  });

  it("lists the 30 days before the last sale when that's further back", () => {
    const { sales } = summarizePrice(
      [sale(10, 231), sale(10, 230), sale(11, 215), sale(10, 200)],
      TODAY,
    );

    expect(sales.map(({ soldOn }) => daysBetween(soldOn, TODAY))).toEqual([
      200, 215, 230,
    ]);
  });

  it.each([1, 200])(
    "says the same with only the sales it needs, last sold %i days ago",
    (lastSold) => {
      const all = Array.from({ length: 200 }, (_, index) =>
        sale(index % 4 === 0 ? 40 : 10 + (index % 3), lastSold + index),
      );
      const oldest = Math.max(
        SALES_NEEDED.days,
        lastSold + SALES_NEEDED.daysBeforeLast,
      );
      const needed = all.filter(
        ({ soldOn }) => daysBetween(soldOn, TODAY) <= oldest,
      );

      expect(needed.length).toBeLessThan(all.length);
      expect(summarizePrice(needed, TODAY)).toEqual(summarizePrice(all, TODAY));
    },
  );
});
