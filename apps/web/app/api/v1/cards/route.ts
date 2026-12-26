import { CARD_COLORS } from "@poniglif/core";
import {
  DECK_CARDS_PER_PAGE,
  type DeckCardSearchResult,
  searchDeckCards,
} from "@poniglif/db";
import { z } from "zod";
import { getDb } from "../../../../server/db";
import { answer, forCollector } from "../../../../server/purchase-api";
import { parsePage } from "../../../../server/page-number";
import { errorsIn } from "../../../../server/purchase-rules";

export const dynamic = "force-dynamic";

const listOf = <Value extends string>(
  values: readonly Value[],
  problem: string,
) =>
  z
    .string()
    .transform((text) => text.split(","))
    .pipe(z.array(z.enum(values, problem)))
    .optional();

const search = z.object({
  q: z.string().default(""),
  type: listOf(
    ["leader", "character", "event", "stage"],
    "type can be leader, character, event or stage, with commas between them.",
  ),
  color: listOf(
    CARD_COLORS,
    `color can be ${CARD_COLORS.join(", ")}, with commas between them.`,
  ),
  owned: z
    .enum(["true", "false"], "owned can be true or false.")
    .default("false"),
  page: z
    .string()
    .default("1")
    .transform(parsePage)
    .pipe(z.number("page must be a whole number, starting at 1.")),
});

/**
 * GET /api/v1/cards?q=mira&type=character,event&color=Red,Green&page=1
 *
 * One result per card number, for building decks. Without a type it leaves out
 * Leaders. With owned=true it lists only the signed-in collector's cards.
 */
export const GET = async (request: Request): Promise<Response> => {
  const { data, error } = search.safeParse(
    Object.fromEntries(new URL(request.url).searchParams),
  );
  if (error) {
    return Response.json(
      { error: Object.values(errorsIn(error))[0] },
      { status: 400 },
    );
  }

  const { q, type, color, owned, page } = data;
  const wanted = { query: q, types: type, colors: color, page };
  const pageOf = (result: DeckCardSearchResult) => ({
    ...result,
    page,
    pageSize: DECK_CARDS_PER_PAGE,
  });
  if (owned === "true") {
    return forCollector(async ({ collection }) =>
      answer(pageOf(await collection.searchDeckCards(wanted))),
    );
  }
  return Response.json(pageOf(await searchDeckCards(getDb(), wanted)));
};
