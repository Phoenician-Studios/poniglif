// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MainMenu } from "./main-menu";

const navigation = vi.hoisted(() => ({ pathname: "/collection" }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

const renderAt = (pathname: string) => {
  navigation.pathname = pathname;
  render(<MainMenu />);
  return within(screen.getByRole("navigation", { name: "Main" }));
};

describe("the main menu", () => {
  it("links to My collection, Search and Decks", () => {
    const menu = renderAt("/collection");

    expect(
      menu
        .getAllByRole("link")
        .map((link) => [link.textContent, link.getAttribute("href")]),
    ).toEqual([
      ["My collection", "/collection"],
      ["Search", "/search"],
      ["Decks", "/decks"],
    ]);
  });

  it.each([
    ["/collection", "My collection"],
    ["/search", "Search"],
    ["/decks", "Decks"],
  ])("marks the current page on %s", (pathname, name) => {
    const menu = renderAt(pathname);

    const current = menu
      .getAllByRole("link")
      .filter((link) => link.getAttribute("aria-current") === "page");
    expect(current.map((link) => link.textContent)).toEqual([name]);
  });

  it("shows a card's page as part of Search", () => {
    const menu = renderAt("/cards/tobin-regular");

    expect(
      menu
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, "true", null]);
  });

  it("shows the import as part of My collection", () => {
    const menu = renderAt("/collection/import");

    expect(
      menu
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual(["true", null, null]);
  });

  it("shows the deck builder as part of Decks", () => {
    const menu = renderAt("/decks/one");

    expect(
      menu
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-current")),
    ).toEqual([null, null, "true"]);
  });

  it("marks nothing on a page that isn't in the menu", () => {
    const menu = renderAt("/abc");

    for (const link of menu.getAllByRole("link")) {
      expect(link.getAttribute("aria-current")).toBeNull();
    }
  });
});
