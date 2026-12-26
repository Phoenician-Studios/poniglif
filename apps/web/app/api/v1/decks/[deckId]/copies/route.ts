import { deckNotFound } from "../../../../../../server/deck-api";
import { answer, forCollector } from "../../../../../../server/purchase-api";

type Context = RouteContext<"/api/v1/decks/[deckId]/copies">;

/** POST /api/v1/decks/{id}/copies makes a copy of the deck. */
export const POST = async (
  _: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const copy = await collection.decks.copy((await params).deckId);
    return copy ? answer(copy, 201) : deckNotFound();
  });
