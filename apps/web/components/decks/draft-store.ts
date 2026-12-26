import type { DeckFormat } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";

/** What the builder is showing, saved or not. */
export type Draft = {
  name: string;
  format: DeckFormat;
  leader: CatalogCard | null;
  cards: { card: CatalogCard; quantity: number }[];
};

type Stored = Draft & {
  /** When the deck that these changes belong to was saved. */
  savedAt: number;
};

const keyOf = (deckId: string) => `poniglif:deck:${deckId}`;

/*
 * Changes that aren't saved yet stay in this browser, so that closing the page
 * or going back doesn't lose them. A browser can refuse to store anything, and
 * then the builder works without this.
 */

export const keepDraft = (deckId: string, draft: Draft, savedAt: number) => {
  try {
    const stored: Stored = { ...draft, savedAt };
    localStorage.setItem(keyOf(deckId), JSON.stringify(stored));
  } catch {
    // The builder still has the changes.
  }
};

export const forgetDraft = (deckId: string) => {
  try {
    localStorage.removeItem(keyOf(deckId));
  } catch {
    // Nothing was stored either.
  }
};

/**
 * A draft from an older version of the site can miss something. Nothing if the
 * deck was saved somewhere else since.
 */
export const readDraft = (
  deckId: string,
  savedAt: number,
): Partial<Draft> | undefined => {
  try {
    const text = localStorage.getItem(keyOf(deckId));
    if (!text) return undefined;
    const { savedAt: from, ...draft } = JSON.parse(text) as Stored;
    if (from === savedAt) return draft;
    forgetDraft(deckId);
  } catch {
    // It can't be read, so there's nothing to bring back.
  }
  return undefined;
};
