import type { CatalogSource, SourcePrinting } from "./catalog-source";

const PAGE_SIZE = 2;

const printing = (
  id: string,
  cardNumber: string,
  name: string,
  variant: string,
  rarity: string,
): SourcePrinting => ({
  id,
  cardNumber,
  name,
  variant,
  rarity,
  language: "en",
  imageUrl: null,
});

const SETS = [
  {
    set: {
      id: "Sample Set: Compass Cove",
      code: "TS10",
      name: "Sample Set: Compass Cove",
    },
    printings: [
      printing("wren-regular", "TS10-001", "Wren Halyard", "Regular", "L"),
      printing("wren-parallel", "TS10-001", "Wren Halyard", "Parallel", "L"),
      printing("odd-regular", "TS10-002", "Odd Fennimore", "Regular", "SR"),
      printing(
        "odd-manga",
        "TS10-002",
        "Odd Fennimore",
        "Alternate Art, Manga",
        "SR",
      ),
      printing(
        "compass-regular",
        "TS10-003",
        "The Honest Compass",
        "Regular",
        "C",
      ),
    ],
  },
];

/** A set that doesn't exist, for development and tests. It needs no key. */
export const madeUpCatalog: CatalogSource = {
  provider: "sample",
  pageSize: PAGE_SIZE,

  listSets: async () => SETS.map(({ set }) => set),

  listPrintings: async ({ id }, page) => {
    const start = page === null ? 0 : Number(page);
    const end = start + PAGE_SIZE;
    const all = SETS.find(({ set }) => set.id === id)?.printings ?? [];
    return {
      printings: all.slice(start, end),
      skipped: 0,
      nextPage: end < all.length ? String(end) : null,
    };
  },
};
