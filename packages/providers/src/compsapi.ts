import { z } from "zod";
import type { AskProvider } from "./provider-request";
import type { SalesSource, SourceSale } from "./sales-source";

/** eBay's sales, from https://compsapi.com/docs. */
export const COMPSAPI = {
  provider: "compsapi",
  baseUrl: "https://api.compsapi.com",
};

const SALES_PER_PAGE = 240;

/**
 * Leaves out titles that hold these words, so they don't take up a page that
 * we pay for. The matching checks the titles again.
 */
const UNWANTED = "-(psa,bgs,cgc,japanese,korean,chinese)";

const dollars = z.number().nonnegative();

const answerSchema = z.object({
  next_page: z.boolean().nullish(),
  items: z.array(
    z.object({
      item_id: z.string().min(1),
      title: z.string().nullable(),
      last_sold: z.iso.datetime({ offset: true }),
      price: dollars.nullable(),
      shipping_cost: dollars.nullish(),
      card: z
        .object({
          graded: z.boolean().nullish(),
          language: z.string().nullish(),
          flags: z.array(z.string()).nullish(),
        })
        .nullish(),
    }),
  ),
});

type Item = z.output<typeof answerSchema>["items"][number];

const toCents = (amount: number) => Math.round(amount * 100);

const toSale = (item: Item): SourceSale[] => {
  const { item_id, title, last_sold, price, shipping_cost, card } = item;
  if (!title || price === null) return [];

  const soldOn = new Date(last_sold).toISOString().slice(0, 10);
  return [
    {
      // A listing with several copies comes back when another one sells, so
      // each day it sells on is a sale of its own.
      id: `${item_id}@${soldOn}`,
      title,
      priceCents: toCents(price),
      shippingCents: shipping_cost == null ? null : toCents(shipping_cost),
      soldOn,
      isGraded: card?.graded ?? false,
      language: card?.language ?? null,
      isLot: card?.flags?.includes("lot") ?? false,
    },
  ];
};

export const createCompsApiSales = (ask: AskProvider): SalesSource => ({
  provider: COMPSAPI.provider,
  listSales: async ({ card, since, until, page }) => {
    const answer = await ask(
      "/v1/sold",
      {
        q: `one piece ${card.number} ${UNWANTED}`,
        start: since,
        end: until,
        size: SALES_PER_PAGE,
        page,
        cards: 1,
        exclude: "junk",
        // Without the sales that were cancelled or refunded.
        completed: "only",
      },
      answerSchema,
    );
    return {
      sales: answer.items
        .flatMap(toSale)
        .filter(({ soldOn }) => soldOn >= since && soldOn <= until),
      hasMore: answer.next_page ?? false,
    };
  },
});
