"use client";

import type { CatalogCard, DeckContents, SavedDeck } from "@poniglif/db";
import { unstable_rethrow } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import type { SaveResult } from "../../server/deck-actions";
import { useIsReady } from "../account/use-is-ready";
import { Button, ButtonRow } from "../button";
import { AddCards } from "./add-cards";
import { DeckCards } from "./deck-cards";
import { DeckHeader } from "./deck-header";
import { DeckNote } from "./deck-note";
import { DeckNumbers } from "./deck-numbers";
import { DeckStatus } from "./deck-status";
import type { Draft } from "./draft-store";
import { PencilIcon } from "./icons";
import { LeaderSheet } from "./leader-sheet";
import { RenameDeck } from "./rename-deck";
import { contentsOf, useDeckDraft, useKeptDraft } from "./use-deck-draft";

type Pane = "deck" | "add";

/** Such as "1xTS01-001" and "4xTS01-002", which other deck tools read too. */
const deckListOf = ({ leader, cards }: Draft) =>
  [
    ...(leader ? [`1x${leader.number}`] : []),
    ...cards.map(({ card, quantity }) => `${quantity}x${card.number}`),
  ].join("\n");

const whyNotSaved = (result: Exclude<SaveResult, { outcome: "saved" }>) =>
  result.outcome === "missing"
    ? "This deck is gone. It was deleted somewhere else."
    : `The deck isn’t saved. ${Object.values(result.errors)[0]}`;

type DeckBuilderProps = {
  deck: SavedDeck;
  save: (contents: DeckContents) => Promise<SaveResult>;
};

/** Where a deck is put together. Changes count once they're saved. */
export const DeckBuilder = ({ deck, save }: DeckBuilderProps) => {
  const builder = useDeckDraft(deck);
  useKeptDraft(deck.id, builder);
  const { draft, total, note, say } = builder;
  const [pane, setPane] = useState<Pane>("deck");
  const [sheet, setSheet] = useState<"rename" | "leader">();
  const [isSaving, startSaving] = useTransition();
  const isReady = useIsReady();
  const deckCards = useRef<HTMLElement>(null);
  const closeSheet = () => setSheet(undefined);

  /** For after a press that removes the button that was pressed. */
  const keepFocus = () => {
    const quietly = { preventScroll: true };
    deckCards.current?.focus(quietly);
    // Phones may be showing the other half.
    if (document.activeElement !== deckCards.current) {
      document.getElementById("content")?.focus(quietly);
    }
  };

  const saveDraft = () =>
    startSaving(async () => {
      try {
        const result = await save(contentsOf(draft));
        if (result.outcome === "saved") {
          builder.markSaved(draft, result.savedAt);
        } else say(whyNotSaved(result));
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        say("The deck isn’t saved. Check your connection and try again.");
      }
    });

  const copyList = async () => {
    try {
      await navigator.clipboard.writeText(deckListOf(draft));
      say("Deck list copied. Paste it anywhere.");
    } catch {
      say("Your browser didn’t allow copying.");
    }
  };

  const takeOne = (card: CatalogCard) => {
    builder.takeOne(card);
    if (builder.quantityOf(card.number) === 1) keepFocus();
  };

  return (
    <>
      <DeckHeader
        title={draft.name}
        beside={
          <button
            type="button"
            aria-label="Rename this deck"
            disabled={!isReady}
            onClick={() => setSheet("rename")}
            className="grid size-11 flex-none place-items-center rounded-full bg-surface transition-transform duration-350 ease-spring hover:scale-108 hover:-rotate-10 disabled:opacity-50 md:size-12.5"
          >
            <PencilIcon />
          </button>
        }
        actions={
          <ButtonRow>
            <Button onClick={saveDraft} disabled={!isReady || isSaving}>
              {isSaving ? "Saving…" : "Save deck"}
            </Button>
            <Button
              variant="secondary"
              onClick={copyList}
              disabled={!isReady || (total === 0 && !draft.leader)}
            >
              Copy deck list
            </Button>
          </ButtonRow>
        }
      />
      <div className="page-width grid grid-cols-[minmax(0,1fr)] pt-1.5 md:pt-7.5">
        <div className="*:not-empty:mb-4.5 md:*:not-empty:mb-6.5">
          <DeckNote note={note} afterAction={keepFocus} />
        </div>
        <div
          role="group"
          aria-label="Show"
          className="sticky top-3 z-10 mb-4.5 grid grid-cols-2 gap-1 rounded-full bg-surface p-1 shadow-[0_6px_18px_#1c243326] md:hidden"
        >
          {(
            [
              ["deck", `Deck (${total})`],
              ["add", "Add cards"],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={pane === id}
              disabled={!isReady}
              onClick={() => setPane(id)}
              className="min-h-11 rounded-full font-bold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white"
            >
              {name}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6.5 md:grid-cols-2">
          <div
            className={`grid min-w-0 gap-4.5 md:gap-6.5 ${pane === "deck" ? "" : "max-md:hidden"}`}
          >
            <DeckStatus
              draft={draft}
              total={total}
              hasChanges={builder.hasChanges}
              onTakeAll={(card) => {
                builder.takeAll(card);
                keepFocus();
              }}
              onTakeMisfits={() => {
                builder.takeMisfits();
                keepFocus();
              }}
            />
            <DeckNumbers cards={draft.cards} />
            <DeckCards
              ref={deckCards}
              draft={draft}
              onPickLeader={() => setSheet("leader")}
              onLess={takeOne}
              onMore={builder.addOne}
            />
          </div>
          <div className={`min-w-0 ${pane === "add" ? "" : "max-md:hidden"}`}>
            <AddCards
              leader={draft.leader}
              quantityOf={builder.quantityOf}
              onLess={builder.takeOne}
              onMore={builder.addOne}
            />
          </div>
        </div>
      </div>
      {sheet === "rename" && (
        <RenameDeck
          name={draft.name}
          onClose={closeSheet}
          rename={async (name) => {
            builder.rename(name);
            return undefined;
          }}
        />
      )}
      {sheet === "leader" && (
        <LeaderSheet
          draft={draft}
          onPick={builder.pickLeader}
          onClose={closeSheet}
        />
      )}
    </>
  );
};
