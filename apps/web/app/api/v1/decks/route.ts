import { readDeckBody } from "../../../../server/deck-api";
import { answer, forCollector } from "../../../../server/purchase-api";

/** GET /api/v1/decks */
export const GET = async (): Promise<Response> =>
  forCollector(async ({ collection }) =>
    answer({ decks: await collection.decks.list() }),
  );

/** POST /api/v1/decks */
export const POST = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { contents, refusal } = await readDeckBody(request);
    return refusal ?? answer(await collection.decks.create(contents), 201);
  });
