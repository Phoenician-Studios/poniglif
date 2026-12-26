import { deckNotFound, readDeckBody } from "../../../../../server/deck-api";
import { renamedDeck } from "../../../../../server/deck-rules";
import {
  answer,
  forCollector,
  readBody,
} from "../../../../../server/purchase-api";

type Context = RouteContext<"/api/v1/decks/[deckId]">;

export const GET = async (_: Request, { params }: Context): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const deck = await collection.decks.find((await params).deckId);
    return deck ? answer(deck) : deckNotFound();
  });

/** Replaces the whole deck, so send every card. */
export const PUT = async (
  request: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { contents, refusal } = await readDeckBody(request);
    if (refusal) return refusal;

    const deck = await collection.decks.save((await params).deckId, contents);
    return deck ? answer(deck) : deckNotFound();
  });

/** Changes only the name. */
export const PATCH = async (
  request: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, refusal } = await readBody(request, renamedDeck);
    if (refusal) return refusal;

    const { deckId } = await params;
    await collection.decks.rename(deckId, data.name);
    const deck = await collection.decks.find(deckId);
    return deck ? answer(deck) : deckNotFound();
  });

export const DELETE = async (
  _: Request,
  { params }: Context,
): Promise<Response> =>
  forCollector(async ({ collection }) =>
    (await collection.decks.delete((await params).deckId))
      ? new Response(null, { status: 204 })
      : deckNotFound(),
  );
