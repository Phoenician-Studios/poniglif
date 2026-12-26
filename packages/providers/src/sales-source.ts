/** One sale, as a marketplace reported it. It isn't matched to a printing yet. */
export type SourceSale = {
  /** The provider's own id, which never changes. */
  id: string;
  title: string;
  /** Without shipping. */
  priceCents: number;
  /** Empty when the provider doesn't say. */
  shippingCents: number | null;
  /** A UTC day, such as "2026-12-24". */
  soldOn: string;
};

type SalesToFind = {
  cardNumber: string;
  /** The first UTC day to include. */
  since: string;
};

/** Where sales come from. Every provider, and the made-up one, looks the same. */
export type SalesSource = {
  /** Saved with each sale, next to the provider's id for it. */
  provider: string;
  listSales: (search: SalesToFind) => Promise<SourceSale[]>;
};
