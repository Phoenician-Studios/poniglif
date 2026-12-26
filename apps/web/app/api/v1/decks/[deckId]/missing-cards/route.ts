import { needsOf, summarizeNeeds } from "@poniglif/core";
import {
  cardNumbersIn,
  getCardStock,
} from "../../../../../../server/card-stock";
import { getDb } from "../../../../../../server/db";
import { deckNotFound } from "../../../../../../server/deck-api";
import { answer, forCollector } from "../../../../../../server/purchase-api";

/** What the saved deck needs that isn't in the collection, and its cost. */
export const GET = async (
  _: Request,
  { params }: RouteContext<"/api/v1/decks/[deckId]/missing-cards">,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const deck = await collection.decks.find((await params).deckId);
    if (!deck) return deckNotFound();

    const stock = new Map(
      (await getCardStock(getDb(), collection, cardNumbersIn(deck))).map(
        (card) => [card.number, card],
      ),
    );
    const { needed, owned, missing, costCents, unpriced, cards } =
      summarizeNeeds(needsOf(deck, (number) => stock.get(number)));
    return answer({
      needed,
      owned,
      missing,
      costCents,
      unpriced,
      cards: cards.map(({ card: { number, name }, ...rest }) => ({
        ...rest,
        number,
        name,
      })),
    });
  });
