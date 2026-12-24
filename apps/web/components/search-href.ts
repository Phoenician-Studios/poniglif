/** The address of a search, with only the parts it needs. */
export const searchHref = (query: string, page = 1): string => {
  const parts = [
    query && `q=${encodeURIComponent(query)}`,
    page > 1 && `page=${page}`,
  ].filter(Boolean);
  return parts.length ? `/search?${parts.join("&")}` : "/search";
};
