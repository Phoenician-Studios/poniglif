/** What goes after the address, with only the parts it needs. */
export const searchParts = (query: string, page = 1): string => {
  const parts = [
    query && `q=${encodeURIComponent(query)}`,
    page > 1 && `page=${page}`,
  ].filter(Boolean);
  return parts.length ? `?${parts.join("&")}` : "";
};

/** The address of a search. */
export const searchHref = (query: string, page = 1): string =>
  `/search${searchParts(query, page)}`;
