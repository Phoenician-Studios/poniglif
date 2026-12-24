import { expect, it } from "vitest";
import { cardHref } from "./card-href";
import { collectionHref, parseSort } from "./collection-href";

it("keeps the order and the page in the address, only when needed", () => {
  expect(collectionHref("value")).toBe("/collection");
  expect(collectionHref("name")).toBe("/collection?sort=name");
  expect(collectionHref("gain", 2)).toBe("/collection?sort=gain&page=2");
});

it("shows the most valuable first unless the address names another order", () => {
  expect(parseSort("newest")).toBe("newest");
  expect(parseSort("sideways")).toBe("value");
  expect(parseSort(undefined)).toBe("value");
});

it("lets a card's page remember where in the collection it was opened", () => {
  expect(cardHref("tobin-regular", { sort: "value", page: 1 })).toBe(
    "/cards/tobin-regular?from=collection",
  );
  expect(cardHref("tobin-regular", { sort: "name", page: 2 })).toBe(
    "/cards/tobin-regular?from=collection&sort=name&page=2",
  );
});
