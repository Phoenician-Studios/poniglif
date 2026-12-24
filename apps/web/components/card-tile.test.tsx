// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { ComponentProps } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cardHref } from "./card-href";
import { CardTile } from "./card-tile";

afterEach(cleanup);

const tobin = {
  id: "tobin-regular",
  cardNumber: "TS01-002",
  name: "Tobin Reed",
  setCode: "TS01",
  setName: "Lantern Sea",
  rarity: "SR",
  variant: "Regular",
  imageUrl: "/sample-cards/tobin.svg",
};

const renderTile = (props: Partial<ComponentProps<typeof CardTile>> = {}) =>
  render(<CardTile printing={tobin} {...props} />).container;

describe("the card tile", () => {
  it("shows the name, card number, set, rarity and which printing it is", () => {
    const tile = renderTile();

    expect(screen.getByRole("heading", { name: "Tobin Reed" })).toBeTruthy();
    for (const text of ["TS01-002", "Lantern Sea", "SR", "Regular"]) {
      expect(tile.textContent).toContain(text);
    }
  });

  it("tells a regular card and its parallel apart in words", () => {
    const regular = renderTile().textContent;
    cleanup();
    const parallel = renderTile({
      printing: { ...tobin, variant: "Parallel" },
    }).textContent;

    expect(regular).toContain("Regular");
    expect(regular).not.toContain("Parallel");
    expect(parallel).toContain("Parallel");
  });

  it("describes the picture for screen readers", () => {
    renderTile();

    expect(screen.getByRole("img").getAttribute("alt")).toBe(
      "Tobin Reed, TS01-002, Regular",
    );
  });

  it("shows the card number when there is no picture", () => {
    renderTile({ printing: { ...tobin, imageUrl: null } });

    const placeholder = screen.getByRole("img", {
      name: "No picture yet for Tobin Reed, TS01-002, Regular",
    });
    expect(placeholder.textContent).toContain("TS01-002");
  });

  it("shows the card number when the picture doesn't load", () => {
    renderTile();

    fireEvent.error(screen.getByRole("img"));

    expect(screen.getByRole("img", { name: /^No picture yet/ })).toBeTruthy();
  });

  it("tries again when the picture's address changes", () => {
    const { rerender } = render(<CardTile printing={tobin} />);
    fireEvent.error(screen.getByRole("img"));

    rerender(<CardTile printing={{ ...tobin, imageUrl: "/new.svg" }} />);

    expect(screen.getByRole("img").getAttribute("src")).toBe("/new.svg");
  });

  it("shows a long name in full", () => {
    const name =
      "Commodore Philippa Ashgrove-Wetherby of the Nineteenth Lantern Fleet";
    renderTile({ printing: { ...tobin, name } });

    expect(screen.getByRole("heading", { name })).toBeTruthy();
  });

  it("shows how many copies and the price when there are any", () => {
    const tile = renderTile({ quantity: 2, price: "$52.32" });

    expect(tile.textContent).toContain("2 copies");
    expect(tile.textContent).toContain("$52.32");
  });

  it("links to the card's own page, unless told otherwise", () => {
    renderTile({ quantity: 2, price: "$52.32" });
    const link = screen.getByRole("link", {
      name: "Tobin Reed, TS01-002, Regular, 2 copies, $52.32",
    });
    expect(link.getAttribute("href")).toBe("/cards/tobin-regular");
    cleanup();

    renderTile({
      href: cardHref(tobin.id, { query: "tobin reed", page: 2 }),
    });
    expect(screen.getByRole("link").getAttribute("href")).toBe(
      "/cards/tobin-regular?q=tobin%20reed&page=2",
    );
  });

  it("leaves out the quantity and the price when there aren't any", () => {
    const without = renderTile().textContent;
    cleanup();

    expect(without).not.toMatch(/cop(y|ies)|\$/);
    expect(renderTile({ quantity: 0 }).textContent).toBe(without);
  });
});
