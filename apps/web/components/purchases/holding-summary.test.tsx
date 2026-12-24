// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { HoldingSummary } from "./holding-summary";

afterEach(cleanup);

const shown = () =>
  screen.getAllByRole("definition").map(({ textContent }) => textContent);

it("shows the copies, their value, cost and profit", () => {
  render(
    <HoldingSummary
      holding={{ copies: 2, costCents: 8250 }}
      priceCents={5232}
    />,
  );
  expect(shown()).toEqual(["2", "$104.64", "$82.50", "+$22.14"]);

  cleanup();
  render(
    <HoldingSummary holding={{ copies: 1, costCents: 500 }} priceCents={200} />,
  );
  expect(shown().at(-1)).toBe("−$3.00");
});

it("says what is missing instead of guessing a profit", () => {
  render(
    <HoldingSummary holding={{ copies: 1, costCents: null }} priceCents={20} />,
  );
  expect(shown()).toEqual(["1", "$0.20", "Unknown", "No Cost yet"]);

  cleanup();
  render(
    <HoldingSummary holding={{ copies: 1, costCents: 0 }} priceCents={null} />,
  );
  expect(shown()).toEqual(["1", "No price now", "$0.00", "No price now"]);
});

it("shows nothing when no copies are left", () => {
  const { container } = render(
    <HoldingSummary holding={{ copies: 0, costCents: 0 }} priceCents={20} />,
  );
  expect(container.childElementCount).toBe(0);
});
