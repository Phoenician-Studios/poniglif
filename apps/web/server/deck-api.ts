import type { DeckContents } from "@poniglif/db";
import { getDb } from "./db";
import { deckContents, findCardErrors } from "./deck-rules";
import { readBody, refuse } from "./purchase-api";

export const deckNotFound = () => refuse(404, "Deck not found.");

type DeckBody =
  | { contents: DeckContents; refusal?: undefined }
  | { contents?: undefined; refusal: Response };

/** Reads a whole deck from a request, and checks that its cards exist. */
export const readDeckBody = async (request: Request): Promise<DeckBody> => {
  const { data, refusal } = await readBody(request, deckContents);
  if (refusal) return { refusal };

  const errors = await findCardErrors(getDb(), data);
  return errors
    ? { refusal: refuse(400, "Some cards need a change.", errors) }
    : { contents: data };
};
