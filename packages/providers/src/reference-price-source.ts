/**
 * Where the rough prices come from that help to match sales. Every provider,
 * and the made-up one, looks the same.
 */
export type ReferencePriceSource = {
  /** The provider whose printings it knows, as saved with each printing. */
  provider: string;
  printingsPerRequest: number;
  /**
   * Sends one request. Takes the provider's own ids and gives cents by id, or
   * null for a printing it has no price for.
   */
  listPrices: (providerIds: string[]) => Promise<Map<string, number | null>>;
};
