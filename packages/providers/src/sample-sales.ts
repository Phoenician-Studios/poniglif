import { type MatchablePrinting, addDays, daysBetween } from "@poniglif/core";
import type { ReferencePriceSource } from "./reference-price-source";
import type { SalesSource, SourceSale } from "./sales-source";

/*
 * Made-up sales and prices, for running everything without a paid plan. They
 * only cover the made-up cards, so they never set the price of a real one. The
 * same card and day always give the same sales, like a real provider does.
 */

/** The provider of the made-up printings in sample-data.sql. */
export const SAMPLE = "sample";

/** The printings with sales in sample-data.sql, at about the same prices. */
const PRICES: Record<string, number> = {
  "mira-regular": 200,
  "mira-parallel": 9_500,
  "tobin-regular": 1_200,
  "tobin-parallel": 8_800,
  "tobin-alternate": 24_500,
  "tobin-reprint": 600,
  "philippa-regular": 350,
  "lanterns-regular": 50,
  "barnaby-regular": 25,
  "teapot-regular": 40,
};

/** A number from 0 up to 1 that is always the same for the same text. */
const chance = (text: string): number => {
  let hash = 2_166_136_261;
  for (const character of text) {
    hash = Math.imul(hash ^ character.charCodeAt(0), 16_777_619);
  }
  // Mixed again, because similar texts still have similar hashes here.
  hash = Math.imul(hash ^ (hash >>> 15), 2_246_822_507);
  hash = Math.imul(hash ^ (hash >>> 13), 3_266_489_909);
  return ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
};

export const createSamplePrices = (): ReferencePriceSource => ({
  provider: SAMPLE,
  printingsPerRequest: 20,
  listPrices: async (providerIds) =>
    new Map(
      providerIds.map((id) => [
        id,
        PRICES[id] ?? 100 + Math.round(chance(id) * 5_000),
      ]),
    ),
});

/** How often each printing sells on a day. */
const SALE_CHANCE = 0.35;

/** How often a day has each kind of sale that we must not count. */
const NOISE_CHANCE = 0.15;

const describeVariant = ({ variant, setCode }: MatchablePrinting) =>
  variant === "Regular" ? "" : ` ${variant} ${setCode}`;

export const createSampleSales = (): SalesSource => ({
  provider: SAMPLE,
  listSales: async ({ card, since, until }) => {
    const [first] = card.printings;
    const title = `One Piece TCG ${card.name} ${card.number}`;

    const salesOn = (day: string): SourceSale[] => {
      const saleOf = (
        kind: string,
        ofTitle: string,
        printing: MatchablePrinting,
        times = 1,
      ): SourceSale => {
        const id = `${card.number}-${day}-${kind}`;
        const spread = 0.85 + chance(`${id} price`) * 0.3;
        return {
          id,
          title: ofTitle,
          priceCents: Math.max(
            1,
            Math.round((printing.referenceCents ?? 100) * times * spread),
          ),
          shippingCents: chance(`${id} shipping`) < 0.5 ? null : 125,
          soldOn: day,
        };
      };
      const happens = (kind: string) =>
        chance(`${card.number} ${day} ${kind}`) < NOISE_CHANCE;

      return [
        ...card.printings
          .filter(
            ({ id }) => chance(`${card.number} ${day} ${id}`) < SALE_CHANCE,
          )
          .map((printing) =>
            saleOf(printing.id, title + describeVariant(printing), printing),
          ),
        ...(first
          ? [
              happens("graded") &&
                saleOf("graded", `${title} PSA 10`, first, 8),
              happens("japanese") &&
                saleOf("japanese", `${title} Japanese`, first, 0.7),
              happens("lot") && saleOf("lot", `Lot of 4 ${title}`, first, 4),
              // Real sellers often call the regular card this.
              happens("misnamed") &&
                saleOf("misnamed", `${title} Alt Art`, first),
            ].filter((sale) => sale !== false)
          : []),
      ];
    };

    const days = Array.from({ length: daysBetween(since, until) + 1 }, (_, i) =>
      addDays(until, -i),
    );
    return { sales: days.flatMap(salesOn), hasMore: false };
  },
});
