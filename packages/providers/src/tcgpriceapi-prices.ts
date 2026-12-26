import { z } from "zod";
import type { AskProvider } from "./provider-request";
import type { ReferencePriceSource } from "./reference-price-source";

/** TCGplayer's prices, from https://tcgpriceapi.com/docs. */
export const TCGPRICEAPI = {
  provider: "tcgpriceapi",
  baseUrl: "https://tcgpriceapi.com",
};

const answerSchema = z.object({
  cards: z.array(
    z.object({
      card_id: z.string(),
      skus: z.array(z.object({ market_price: z.number().nullish() })),
    }),
  ),
});

export const createTcgPriceApiPrices = (
  ask: AskProvider,
  printingsPerRequest: number,
): ReferencePriceSource => ({
  provider: TCGPRICEAPI.provider,
  printingsPerRequest,
  listPrices: async (providerIds) => {
    const { cards } = await ask("/v1/cards/lookup", {}, answerSchema, {
      card_ids: providerIds,
      condition: "Near Mint",
      language: "English",
      sources: ["tcgplayer"],
    });
    // A zero means nobody has sold one, not that it's free.
    const found = new Map(
      cards.map(({ card_id, skus }) => {
        const prices = skus.flatMap(({ market_price }) => market_price || []);
        return [
          card_id,
          prices.length ? Math.round(Math.min(...prices) * 100) : null,
        ];
      }),
    );
    return new Map(providerIds.map((id) => [id, found.get(id) ?? null]));
  },
});
