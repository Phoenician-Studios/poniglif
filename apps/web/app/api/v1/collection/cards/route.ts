import {
  MOST_CARDS_ASKED,
  getCardStock,
} from "../../../../../server/card-stock";
import { getDb } from "../../../../../server/db";
import {
  answer,
  forCollector,
  refuse,
} from "../../../../../server/purchase-api";

/**
 * GET /api/v1/collection/cards?number=OP01-001,OP01-002
 *
 * How many copies of each card the collector owns, of every printing together,
 * and what another copy costs.
 */
export const GET = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const asked = new URL(request.url).searchParams.get("number") ?? "";
    const numbers = [...new Set(asked.split(",").filter(Boolean))];
    if (numbers.length === 0 || numbers.length > MOST_CARDS_ASKED) {
      return refuse(
        400,
        `number must be 1 to ${MOST_CARDS_ASKED} card numbers, with commas between them.`,
      );
    }
    return answer({ cards: await getCardStock(getDb(), collection, numbers) });
  });
