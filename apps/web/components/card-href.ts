import { searchParts } from "./search-href";

type FromSearch = {
  query: string;
  page: number;
};

/** The address of a card's page. It can remember the search it came from. */
export const cardHref = (printingId: string, from?: FromSearch): string =>
  `/cards/${encodeURIComponent(printingId)}${from ? searchParts(from.query, from.page) : ""}`;
