"use client";

import {
  DECK_SIZE,
  type DeckFormat,
  MOST_COPIES_IN_DECK,
  countCards,
  sharesColor,
} from "@poniglif/core";
import type { CatalogCard, SavedDeck } from "@poniglif/db";
import { useEffect, useRef, useState } from "react";
import type { Note } from "./deck-note";
import { type Draft, forgetDraft, keepDraft, readDraft } from "./draft-store";
import { FORMAT_NAMES, cardsText, countText } from "./wording";

/** Cheapest to play first, like the saved deck and the card search. */
const inOrder = (cards: Draft["cards"]) =>
  [...cards].sort(
    ({ card: a }, { card: b }) =>
      (a.cost ?? Infinity) - (b.cost ?? Infinity) ||
      (a.number < b.number ? -1 : 1),
  );

const draftOf = ({ name, format, leader, cards }: Draft): Draft => ({
  name,
  format,
  leader,
  cards,
});

/** What a save sends. Two drafts with the same contents are the same. */
export const contentsOf = ({ name, format, leader, cards }: Draft) => ({
  name,
  format,
  leaderNumber: leader?.number ?? null,
  cards: cards.map(({ card, quantity }) => ({ number: card.number, quantity })),
});

const isSame = (one: Draft, other: Draft) =>
  JSON.stringify(contentsOf(one)) === JSON.stringify(contentsOf(other));

/** A card whose color we don't know isn't marked, like in the rule check. */
export const fits = (card: CatalogCard, leader: CatalogCard | null) =>
  !leader ||
  leader.colors.length === 0 ||
  card.colors.length === 0 ||
  sharesColor(leader, card);

export const misfitsIn = (cards: Draft["cards"], leader: CatalogCard | null) =>
  cards.filter(({ card }) => !fits(card, leader));

type DeckDraftOptions = {
  /** Some cards say that a deck can have any number of them. */
  allowsAnyCopies: (card: CatalogCard) => boolean;
};

/** The deck being built, and what changes it. Nothing here saves it. */
export const useDeckDraft = (
  deck: SavedDeck,
  { allowsAnyCopies }: DeckDraftOptions,
) => {
  const [draft, setDraft] = useState(() => draftOf(deck));
  const [saved, setSaved] = useState(() => ({
    draft: draftOf(deck),
    at: deck.updatedAt.getTime(),
  }));
  const [note, setNote] = useState<Note>();
  const total = countCards(draft.cards);
  const hasChanges = !isSame(draft, saved.draft);

  // Only in the browser, so the first page is the same as the server's.
  useEffect(() => {
    const stored = readDraft(deck.id, saved.at);
    if (!stored) return;
    const kept = { ...saved.draft, ...stored };
    if (isSame(kept, saved.draft)) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDraft(kept);
    setNote({
      text: "Your unsaved changes are back.",
      action: {
        name: "Discard them",
        run: () => {
          setDraft(saved.draft);
          setNote({ text: "Changes discarded." });
        },
      },
    });
    // Only once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const change = (next: Partial<Draft>, text: string) => {
    const before = draft;
    setDraft({ ...draft, ...next });
    setNote({
      text,
      action: {
        name: "Undo",
        run: () => {
          setDraft(before);
          setNote({ text: "Put back." });
        },
      },
    });
  };

  const setQuantity = (card: CatalogCard, quantity: number) => {
    const others = draft.cards.filter(
      (entry) => entry.card.number !== card.number,
    );
    const cards =
      quantity > 0 ? inOrder([...others, { card, quantity }]) : others;
    const count = countText(countCards(cards));
    change(
      { cards },
      quantity > 0
        ? `${card.name}: ${quantity} in your deck. ${count} cards.`
        : `${card.name} removed. ${count} cards.`,
    );
  };

  const quantityOf = (number: string) =>
    draft.cards.find(({ card }) => card.number === number)?.quantity ?? 0;

  return {
    draft,
    total,
    note,
    say: (text: string) => setNote({ text }),
    hasChanges,
    savedAt: saved.at,
    quantityOf,

    addOne: (card: CatalogCard) => {
      const quantity = quantityOf(card.number);
      if (quantity >= MOST_COPIES_IN_DECK && !allowsAnyCopies(card)) {
        setNote({
          text: `A deck can hold ${MOST_COPIES_IN_DECK} copies of ${card.number} at most.`,
        });
      } else if (total >= DECK_SIZE) {
        setNote({
          text: `Your deck is full at ${DECK_SIZE} cards. Take one out first.`,
        });
      } else setQuantity(card, quantity + 1);
    },

    takeOne: (card: CatalogCard) => {
      const quantity = quantityOf(card.number);
      if (quantity > 0) setQuantity(card, quantity - 1);
    },

    /** Takes out the copies above this many. */
    keepOnly: (card: CatalogCard, quantity: number) =>
      setQuantity(card, quantity),

    takeMisfits: () => {
      const cards = draft.cards.filter(({ card }) => fits(card, draft.leader));
      const left = countCards(cards);
      change(
        { cards },
        `${cardsText(total - left)} taken out. ${countText(left)} cards.`,
      );
    },

    pickLeader: (leader: CatalogCard) => {
      if (leader.number === draft.leader?.number) return;
      const misfits = countCards(misfitsIn(draft.cards, leader));
      const effect =
        misfits > 0
          ? `${cardsText(misfits)} no longer ${misfits === 1 ? "fits" : "fit"}.`
          : draft.cards.length > 0
            ? "All your cards fit."
            : "";
      change(
        { leader },
        `${draft.leader ? "Leader changed to" : "Your Leader is"} ${leader.name}. ${effect}`.trim(),
      );
    },

    pickFormat: (format: DeckFormat) =>
      change({ format }, `Format changed to ${FORMAT_NAMES[format]}.`),

    rename: (name: string) => change({ name }, `Renamed to ${name}.`),

    /** The deck was saved as it was in `savedDraft`. */
    markSaved: (savedDraft: Draft, at: number) => {
      setSaved({ draft: savedDraft, at });
      setNote({
        text:
          countCards(savedDraft.cards) === DECK_SIZE && savedDraft.leader
            ? `${savedDraft.name} saved.`
            : `${savedDraft.name} saved as a draft.`,
      });
    },
  };
};

/** Keeps unsaved changes in the browser until the deck is saved. */
export const useKeptDraft = (
  deckId: string,
  { draft, hasChanges, savedAt }: ReturnType<typeof useDeckDraft>,
) => {
  const hadChanges = useRef(false);

  useEffect(() => {
    if (hasChanges) {
      keepDraft(deckId, draft, savedAt);
      hadChanges.current = true;
    }
    // The kept changes are read just after the page opens, so until then there
    // are none here. Don't lose them.
    else if (hadChanges.current) forgetDraft(deckId);
  }, [deckId, draft, hasChanges, savedAt]);
};
