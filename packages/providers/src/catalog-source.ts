/** A set as the provider lists it. */
export type SourceSet = {
  /** What the provider calls it. We send this back to get its cards. */
  id: string;
  /** Short and unique, such as "OP05". */
  code: string;
  name: string;
};

/** One version of a card, such as its parallel. */
export type SourcePrinting = {
  /** The provider's own id, which never changes. */
  id: string;
  cardNumber: string;
  name: string;
  /** "Regular", or what sets it apart, such as "Alternate Art, Manga". */
  variant: string;
  rarity: string;
  language: string;
  imageUrl: string | null;
};

export type SourcePage = {
  printings: SourcePrinting[];
  /** Things on this page that aren't cards, such as booster boxes. */
  skipped: number;
  /** Gives the next page. Empty on the last one. */
  nextPage: string | null;
};

/** Where cards come from. Every provider, and the made-up one, looks the same. */
export type CatalogSource = {
  /** Saved with each printing, next to the provider's id for it. */
  provider: string;
  /** The most cards on one page. */
  pageSize: number;
  listSets: () => Promise<SourceSet[]>;
  listPrintings: (
    set: Pick<SourceSet, "id">,
    page: string | null,
  ) => Promise<SourcePage>;
};
