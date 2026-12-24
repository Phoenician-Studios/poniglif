import type { CollectionSort } from "@poniglif/core";
import { collectionParts } from "./collection-href";
import { searchParts } from "./search-href";

type FromSearch = {
  query: string;
  page: number;
};

type FromCollection = {
  sort: CollectionSort;
  page: number;
};

const partsOf = (from: FromSearch | FromCollection): string =>
  "sort" in from
    ? `?${new URLSearchParams([["from", "collection"], ...collectionParts(from.sort, from.page)])}`
    : searchParts(from.query, from.page);

/** The address of a card's page. It can remember the list it came from. */
export const cardHref = (
  printingId: string,
  from?: FromSearch | FromCollection,
): string =>
  `/cards/${encodeURIComponent(printingId)}${from ? partsOf(from) : ""}`;
