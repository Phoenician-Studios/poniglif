import { COLLECTION_SORTS, type CollectionSort } from "@poniglif/core";

const FIRST_SORT: CollectionSort = "value";

/** What someone asked for in an address. Anything else is the usual order. */
export const parseSort = (text: string | undefined): CollectionSort =>
  COLLECTION_SORTS.find((sort) => sort === text) ?? FIRST_SORT;

/** What goes after the address, with only the parts it needs. */
export const collectionParts = (
  sort: CollectionSort,
  page = 1,
): [string, string][] => [
  ...(sort === FIRST_SORT ? [] : [["sort", sort] satisfies [string, string]]),
  ...(page > 1 ? [["page", String(page)] satisfies [string, string]] : []),
];

/** The address of My collection, in an order and on a page. */
export const collectionHref = (sort: CollectionSort, page = 1): string => {
  const parts = new URLSearchParams(collectionParts(sort, page)).toString();
  return `/collection${parts && `?${parts}`}`;
};
