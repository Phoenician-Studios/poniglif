import type { MatchableCard, SaleToMatch } from "@poniglif/core";

/** One sale, as a marketplace reported it. It isn't matched to a printing yet. */
export type SourceSale = SaleToMatch & {
  /** The provider's own id, which never changes. */
  id: string;
  /** Empty when the provider doesn't say. */
  shippingCents: number | null;
  /** A UTC day, such as "2026-12-24". */
  soldOn: string;
};

export type SalesToFind = {
  card: MatchableCard;
  /** The first UTC day to include. */
  since: string;
  /** The last UTC day to include. */
  until: string;
  /** Starts at 1. */
  page: number;
};

export type SalesPage = {
  /** Newest first. */
  sales: SourceSale[];
  hasMore: boolean;
};

/** Where sales come from. Every provider, and the made-up one, looks the same. */
export type SalesSource = {
  /** Saved with each sale, next to the provider's id for it. */
  provider: string;
  /** Sends one request. */
  listSales: (search: SalesToFind) => Promise<SalesPage>;
};
