// @vitest-environment jsdom
import { addDays, summarizePrice } from "@poniglif/core";
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PriceChart } from "./price-chart";
import { lowDataLabel, priceLabel, priceSource } from "./price-text";
import { SalesList } from "./sales-list";

afterEach(cleanup);

const TODAY = "2026-12-24";

const summaryOf = (...sales: [dollars: number, daysAgo: number][]) =>
  summarizePrice(
    sales.map(([dollars, daysAgo], index) => ({
      id: String(index),
      priceCents: dollars * 100,
      soldOn: addDays(TODAY, -daysAgo),
    })),
    TODAY,
  );

const wordsFor = (...sales: [dollars: number, daysAgo: number][]) => {
  const { price } = summaryOf(...sales);
  return [priceLabel(price), lowDataLabel(price), priceSource(price, TODAY)];
};

describe("what the page says about a price", () => {
  it("says how many sales it's from and when it was updated", () => {
    expect(wordsFor([10, 21], [12, 12], [14, 5], [40, 2])).toEqual([
      "$12.00",
      undefined,
      "Average of 3 sales, last 30 days. Updated Dec 24, 2026",
    ]);
  });

  it("labels low data, and why", () => {
    expect(wordsFor([10, 3])).toEqual([
      "$10.00",
      "Low data: few sales",
      "From 1 sale in the last 30 days. Updated Dec 24, 2026",
    ]);
    expect(wordsFor([10, 3], [10, 3], [40, 3], [40, 3])[1]).toBe(
      "Low data: sales far apart",
    );
  });

  it("shows the last known price and its date", () => {
    expect(wordsFor([3, 60], [4, 50], [5, 41])).toEqual([
      "$4.00",
      undefined,
      "Last known price, from Nov 13, 2026. Nothing sold in the last 30 days.",
    ]);
  });

  it("says so when it has never sold", () => {
    expect(wordsFor()).toEqual([
      "No price yet",
      undefined,
      "We haven’t seen a sale of this printing.",
    ]);
  });
});

describe("the list of sales", () => {
  it("lists every sale with its date and price, and marks the ones left out", () => {
    const { sales } = summaryOf([10, 21], [12, 12], [14, 5], [40, 2], [7, 50]);
    render(<SalesList sales={sales} today={TODAY} />);

    const rows = screen.getAllByRole("listitem", { hidden: true });
    expect(rows.map((row) => row.textContent)).toEqual([
      "Dec 22Left out$40.00",
      "Dec 19$14.00",
      "Dec 12$12.00",
      "Dec 3$10.00",
      "Nov 4$7.00",
    ]);
    expect(screen.getByText("Older sales, back to Nov 4")).toBeTruthy();
    expect(
      screen.getByText(
        "The Current Price is the average of the 3 sales that count.",
      ),
    ).toBeTruthy();
  });

  it("shows older sales straight away when nothing sold lately", () => {
    const { sales } = summaryOf([3, 64], [4, 41]);
    render(<SalesList sales={sales} today={TODAY} />);

    expect(screen.getByRole("heading", { name: "Older sales" })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
  });
});

describe("the price chart", () => {
  const drawingOf = (...sales: [dollars: number, daysAgo: number][]) => {
    render(<PriceChart {...summaryOf(...sales)} />);
    return screen.getAllByRole("img")[0]!;
  };

  it("describes itself in words", () => {
    expect(
      drawingOf([10, 80], [12, 12], [14, 5]).getAttribute("aria-label"),
    ).toBe(
      "Current Price over 90 days, rising from $10.00 to $13.00, with 3 sales. The sales are also in a list on this page.",
    );
  });

  it("marks a sale that was left out", () => {
    const chart = drawingOf([10, 21], [12, 12], [14, 5], [40, 2]);

    expect(within(chart).getByText("$40 left out")).toBeTruthy();
    expect(within(chart).getByText("Dec 22: $40.00, left out")).toBeTruthy();
    expect(screen.getByText("Cross: sale left out")).toBeTruthy();
  });

  it("labels each line of the scale once, up to the highest price", () => {
    const labels = [...drawingOf([14, 5], [40, 2]).querySelectorAll("text")]
      .filter((text) => text.getAttribute("x") === "36")
      .map((text) => [text.textContent, text.getAttribute("y")]);

    expect(labels.map(([words]) => words)).toEqual(["$0", "$20", "$40"]);
    expect(new Set(labels.map(([, y]) => y)).size).toBe(3);
  });

  it("isn't squashed by one enormous sale", () => {
    const chart = drawingOf([10, 21], [10, 12], [10, 5], [5000, 2]);

    expect(within(chart).getByText("$30")).toBeTruthy();
    expect(within(chart).queryByText("$2,000")).toBeNull();
    expect(within(chart).getByText("$5,000 left out")).toBeTruthy();
  });

  it("leaves a gap on days without a price", () => {
    const line = drawingOf([10, 80], [12, 5]).querySelector(
      "path.stroke-primary",
    );
    expect(line?.getAttribute("d")?.match(/M/g)).toHaveLength(2);
  });
});
