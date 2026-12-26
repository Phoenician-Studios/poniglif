import { deckNotFound } from "../../../../../../server/deck-api";
import { loadDeckRules, resultOf } from "../../../../../../server/deck-check";
import { answer, forCollector } from "../../../../../../server/purchase-api";

type Context = RouteContext<"/api/v1/decks/[deckId]/check">;

/** GET /api/v1/decks/{id}/check compares the deck with the official rules. */
export const GET = async (_: Request, { params }: Context): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const [deck, official] = await Promise.all([
      collection.decks.find((await params).deckId),
      loadDeckRules(),
    ]);
    if (!deck) return deckNotFound();

    return answer({
      format: deck.format,
      ...resultOf(deck, official),
      rulesCheckedOn: official.rules?.checkedOn ?? null,
    });
  });
