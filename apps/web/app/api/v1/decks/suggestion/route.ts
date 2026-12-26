import { PLAY_STYLES } from "@poniglif/core";
import { findLeader } from "@poniglif/db";
import { z } from "zod";
import {
  HIGHEST_VARIATION,
  wishesOf,
} from "../../../../../components/decks/suggestion-choices";
import {
  reasonText,
  suggestedNameOf,
} from "../../../../../components/decks/suggestion-wording";
import { getDb } from "../../../../../server/db";
import { loadDeckRules } from "../../../../../server/deck-check";
import { getSuggestion } from "../../../../../server/deck-suggestion";
import {
  answer,
  forCollector,
  refuse,
} from "../../../../../server/purchase-api";
import { errorsIn } from "../../../../../server/purchase-rules";

const TRY_NEEDED = `try must be a whole number from 0 to ${HIGHEST_VARIATION}.`;

const wanted = z.object({
  leader: z.string("Give the card number of a Leader.").min(1).max(40),
  format: z
    .enum(["standard", "extra"], "format can be standard or extra.")
    .default("standard"),
  style: z
    .enum(PLAY_STYLES, `style can be ${PLAY_STYLES.join(", ")}.`)
    .default("balanced"),
  owned: z
    .enum(["true", "false"], "owned can be true or false.")
    .default("false"),
  budget: z.string().default(""),
  try: z
    .string()
    .regex(/^\d{1,3}$/, TRY_NEEDED)
    .default("0")
    .transform(Number),
});

/**
 * GET /api/v1/decks/suggestion?leader=OP01-001&style=fast&budget=60
 *
 * A legal deck for a Leader, or what's missing for one. Nothing is saved. Send
 * the deck to POST /api/v1/decks to keep it.
 */
export const GET = async (request: Request): Promise<Response> =>
  forCollector(async ({ collection }) => {
    const { data, error } = wanted.safeParse(
      Object.fromEntries(new URL(request.url).searchParams),
    );
    if (error) return refuse(400, Object.values(errorsIn(error))[0]!);

    const { format, style, budget } = data;
    const wishes = wishesOf({
      leaderNumber: data.leader,
      format,
      style,
      onlyOwned: data.owned === "true",
      budget,
      variation: data.try,
    });
    if (!wishes) {
      return refuse(400, "budget must be an amount in dollars, such as 60.");
    }
    const db = getDb();
    const leader = await findLeader(db, data.leader);
    if (!leader) return refuse(404, "Leader not found.");

    const suggestion = await getSuggestion(
      db,
      collection,
      { leader, format, wishes },
      await loadDeckRules(),
    );
    if (suggestion.outcome === "none") return answer(suggestion);

    const { cards, needs } = suggestion;
    return answer({
      outcome: "deck",
      deck: {
        name: suggestedNameOf(style, leader),
        format,
        leaderNumber: leader.number,
        cards: cards.map(({ card: { number, name }, quantity, reason }) => ({
          number,
          name,
          quantity,
          reason: reasonText({ reason, quantity }),
        })),
      },
      owned: needs.owned,
      missing: needs.missing,
      costCents: needs.costCents,
      unpriced: needs.unpriced,
    });
  });
