"use server";

import type { DeckContents } from "@poniglif/db";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { deckHref, decksHref, generateHref } from "../components/decks/hrefs";
import { requireCollector } from "./app-auth";
import { getDb } from "./db";
import {
  type DeckErrors,
  deckContents,
  findCardErrors,
  renamedDeck,
} from "./deck-rules";
import { errorsIn } from "./purchase-rules";

/*
 * What the deck screens do. Anyone can call these with anything, like an API
 * route, so each one checks who is signed in and what it was sent.
 */

type Invalid = { outcome: "invalid"; errors: DeckErrors };
type Refused = Invalid | { outcome: "missing" };

export type SaveResult = { outcome: "saved"; savedAt: number } | Refused;
export type AcceptResult = Invalid;
export type RenameResult = { outcome: "renamed" } | Refused;
export type CopyResult =
  { outcome: "copied"; id: string; name: string } | { outcome: "missing" };

/** Saves an empty deck and opens it. */
export const createDeck = async (): Promise<void> => {
  const { collection } = await requireCollector(decksHref);
  const { id } = await collection.decks.create({
    name: "New deck",
    leaderNumber: null,
    cards: [],
  });
  redirect(deckHref(id));
};

/** Saves a suggested deck and opens it. Only comes back if it's refused. */
export const acceptDeck = async (
  contents: DeckContents,
): Promise<AcceptResult> => {
  const { collection } = await requireCollector(generateHref);
  const { data, error } = deckContents.safeParse(contents);
  if (error) return { outcome: "invalid", errors: errorsIn(error) };
  const errors = await findCardErrors(getDb(), data);
  if (errors) return { outcome: "invalid", errors };

  const { id } = await collection.decks.create(data);
  redirect(deckHref(id));
};

export const saveDeck = async (
  id: string,
  contents: DeckContents,
): Promise<SaveResult> => {
  const { collection } = await requireCollector(deckHref(String(id)));
  const { data, error } = deckContents.safeParse(contents);
  if (error) return { outcome: "invalid", errors: errorsIn(error) };
  const errors = await findCardErrors(getDb(), data);
  if (errors) return { outcome: "invalid", errors };

  const saved = await collection.decks.save(String(id), data);
  if (!saved) return { outcome: "missing" };
  refresh();
  return { outcome: "saved", savedAt: saved.updatedAt.getTime() };
};

export const renameDeck = async (
  id: string,
  name: string,
): Promise<RenameResult> => {
  const { collection } = await requireCollector(decksHref);
  const { data, error } = renamedDeck.safeParse({ name });
  if (error) return { outcome: "invalid", errors: errorsIn(error) };
  if (!(await collection.decks.rename(String(id), data.name))) {
    return { outcome: "missing" };
  }
  refresh();
  return { outcome: "renamed" };
};

export const copyDeck = async (id: string): Promise<CopyResult> => {
  const { collection } = await requireCollector(decksHref);
  const copy = await collection.decks.copy(String(id));
  refresh();
  return copy
    ? { outcome: "copied", id: copy.id, name: copy.name }
    : { outcome: "missing" };
};

/** A deck that's already gone counts as deleted. */
export const deleteDeck = async (id: string): Promise<void> => {
  const { collection } = await requireCollector(decksHref);
  await collection.decks.delete(String(id));
  refresh();
};
