// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, expect, it } from "vitest";
import { HoldingTile } from "./holding-tile";

afterEach(cleanup);

const holding = {
  printing: {
    id: "tobin-regular",
    cardNumber: "TS01-002",
    name: "Tobin Reed",
    setCode: "TS01",
    setName: "Lantern Sea",
    rarity: "SR",
    variant: "Regular",
    imageUrl: null,
  },
  copies: 2,
  costCents: 8250,
  priceCents: 5232,
  valueCents: 10464,
  gainCents: 2214,
};

const renderTile = (
  changes: Partial<ComponentProps<typeof HoldingTile>["holding"]> = {},
) => {
  const { container } = render(
    <HoldingTile
      holding={{ ...holding, ...changes }}
      from={{ sort: "name", page: 1 }}
    />,
  );
  return container.textContent;
};

it("shows the copies, value, price of one, Cost and gain", () => {
  const text = renderTile();

  for (const part of [
    "x2",
    "$104.64",
    "$52.32 each",
    "Cost $82.50",
    "+$22.14",
  ]) {
    expect(text).toContain(part);
  }
});

it("reads everything out as one link, which can lead back", () => {
  renderTile();

  expect(
    screen
      .getByRole("link", {
        name: "Tobin Reed, TS01-002, Regular, 2 copies, $104.64, $52.32 each, Cost $82.50, Gain or loss +$22.14",
      })
      .getAttribute("href"),
  ).toBe("/cards/tobin-regular?from=collection&sort=name");
});

it("doesn't repeat the price when there's one copy", () => {
  const text = renderTile({ copies: 1, valueCents: 5232, gainCents: -3018 });

  expect(text).not.toContain("each");
  expect(text).toContain("−$30.18");
});

it("says what isn't known instead of guessing", () => {
  expect(renderTile({ costCents: null, gainCents: null })).toMatch(
    /Cost unknown.*No Cost yet/,
  );
  cleanup();
  expect(
    renderTile({ priceCents: null, valueCents: null, gainCents: null }),
  ).toMatch(/No price now.*Cost \$82\.50.*No price now/);
});
