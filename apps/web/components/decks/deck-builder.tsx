"use client";

import {
  type DeckRules,
  allowsAnyCopies,
  checkDeck,
  needsOf,
  summarizeNeeds,
} from "@poniglif/core";
import type { CatalogCard, DeckContents, SavedDeck } from "@poniglif/db";
import { unstable_rethrow } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { flushSync } from "react-dom";
import type { NumberedStock } from "../../server/card-stock";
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
import { flagsFor } from "./flags";
import { PencilIcon } from "./icons";
import { LeaderSheet } from "./leader-sheet";
import { MissingCards } from "./missing-cards";
import { OwnedSummary } from "./owned-summary";
import { PairSheet } from "./pair-sheet";
import { RenameDeck } from "./rename-deck";
import { useCardStock } from "./use-card-stock";
import { contentsOf, useDeckDraft, useKeptDraft } from "./use-deck-draft";

type Pane = "deck" | "add" | "missing";

type Listed = { card: { number: string }; quantity: number };

/** Such as "1xTS01-001" and "4xTS01-002", which other deck tools read too. */
const listOf = (cards: Listed[]) =>
  cards.map(({ card, quantity }) => `${quantity}x${card.number}`).join("\n");

const deckListOf = ({ leader, cards }: Draft) =>
  listOf([...(leader ? [{ card: leader, quantity: 1 }] : []), ...cards]);

const whyNotSaved = (result: Exclude<SaveResult, { outcome: "saved" }>) =>
  result.outcome === "missing"
    ? "This deck is gone. It was deleted somewhere else."
    : `The deck isn’t saved. ${Object.values(result.errors)[0]}`;

type DeckBuilderProps = {
  deck: SavedDeck;
  /** What the collector has of the cards in the saved deck. */
  stock: NumberedStock[];
  /** Undefined when nobody has loaded them. */
  rules: DeckRules | undefined;
  /** The day the rules are for, such as "2026-12-24". */
  today: string;
  save: (contents: DeckContents) => Promise<SaveResult>;
};

/** Where a deck is put together. Changes count once they're saved. */
export const DeckBuilder = ({
  deck,
  stock: savedStock,
  rules,
  today,
  save,
}: DeckBuilderProps) => {
  const builder = useDeckDraft(deck, {
    allowsAnyCopies: (card) => allowsAnyCopies(card, rules, today),
  });
  useKeptDraft(deck.id, builder);
  const { draft, total, note, say } = builder;
  const [pane, setPane] = useState<Pane>("deck");
  const [sheet, setSheet] = useState<"rename" | "leader">();
  const [pair, setPair] = useState<CatalogCard[]>();
  const [isSaving, startSaving] = useTransition();
  const isReady = useIsReady();
  const deckCards = useRef<HTMLElement>(null);
  const addCards = useRef<HTMLDivElement>(null);
  const stock = useCardStock(savedStock);
  const needs = summarizeNeeds(needsOf(draft, stock.stockOf));
  const { ask } = stock;
  const numbers = [draft.leader, ...draft.cards.map(({ card }) => card)]
    .flatMap((card) => card?.number ?? [])
    .join(",");
  // Unsaved changes can have cards that didn't come with the page.
  useEffect(() => ask(numbers.split(",").filter(Boolean)), [ask, numbers]);
  const closeSheet = () => setSheet(undefined);
  const check = checkDeck(draft, rules, today);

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

  const copy = async (list: string, done: string) => {
    try {
      await navigator.clipboard.writeText(list);
      say(done);
    } catch {
      say("Your browser didn’t allow copying.");
    }
  };

  /** The other one comes out. A deck can't be without a Leader, so pick one. */
  const keepOneOf = (cards: CatalogCard[], kept: CatalogCard) => {
    // The pop-up has to be gone before anything else can take the focus.
    flushSync(() => setPair(undefined));
    const other = cards.find(({ number }) => number !== kept.number);
    if (!other) return;
    if (other.number === draft.leader?.number) setSheet("leader");
    else {
      builder.keepOnly(other, 0);
      keepFocus();
    }
  };

  const takeOne = (card: CatalogCard) => {
    builder.takeOne(card);
    if (builder.quantityOf(card.number) === 1) keepFocus();
  };

  const missingName = needs.isComplete
    ? `Missing (${needs.missing})`
    : "Missing";
  const ownedSummary = (
    <OwnedSummary
      needs={needs}
      hasLeader={draft.leader !== null}
      hasFailed={numbers.split(",").some(stock.hasFailed)}
      onTryAgain={stock.tryAgain}
    />
  );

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
              onClick={() =>
                copy(deckListOf(draft), "Deck list copied. Paste it anywhere.")
              }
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
          className="sticky top-3 z-10 mb-4.5 grid grid-cols-3 gap-1 rounded-full bg-surface p-1 shadow-[0_6px_18px_#1c243326] md:hidden"
        >
          {(
            [
              ["deck", `Deck (${total})`],
              ["add", "Add cards"],
              ["missing", missingName],
            ] as const
          ).map(([id, name]) => (
            <button
              key={id}
              type="button"
              aria-pressed={pane === id}
              disabled={!isReady}
              onClick={() => setPane(id)}
              className="min-h-11 rounded-full text-[15px] font-bold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white max-[345px]:text-[13px]"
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
              isReady={isReady}
              check={check}
              rules={rules}
              today={today}
              onPickFormat={builder.pickFormat}
              fixes={{
                addCards: () => {
                  // Phones have to show the field before it can take the focus.
                  flushSync(() => setPane("add"));
                  addCards.current?.querySelector("input")?.focus();
                },
                pickLeader: () => setSheet("leader"),
                keepOnly: (card, quantity) => {
                  builder.keepOnly(card, quantity);
                  keepFocus();
                },
                choose: setPair,
              }}
              onTakeMisfits={() => {
                builder.takeMisfits();
                keepFocus();
              }}
            >
              {ownedSummary}
            </DeckStatus>
            <DeckNumbers cards={draft.cards} />
            <DeckCards
              ref={deckCards}
              draft={draft}
              stockOf={stock.stockOf}
              flags={flagsFor(check.problems)}
              onPickLeader={() => setSheet("leader")}
              onLess={takeOne}
              onMore={builder.addOne}
            />
          </div>
          <div
            ref={addCards}
            className={`grid min-w-0 animate-rise grid-cols-[minmax(0,1fr)] gap-5.5 rounded-box bg-surface px-5 py-6 md:px-6 min-[69rem]:px-8 ${pane === "deck" ? "max-md:hidden" : ""}`}
          >
            <div
              role="group"
              aria-label="Show in this box"
              className="flex gap-2 max-md:hidden"
            >
              {(
                [
                  ["add", "Add cards"],
                  ["missing", missingName],
                ] as const
              ).map(([id, name]) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={(pane === "missing") === (id === "missing")}
                  disabled={!isReady}
                  onClick={() => setPane(id)}
                  className="min-h-11 rounded-full border-2 border-ink px-4 text-[15px] font-bold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white"
                >
                  {name}
                </button>
              ))}
            </div>
            {/* Only hidden, so that the search is still there on return. */}
            <div className={pane === "missing" ? "hidden" : ""}>
              <AddCards
                leader={draft.leader}
                quantityOf={builder.quantityOf}
                stockOf={stock.stockOf}
                askStock={ask}
                onLess={builder.takeOne}
                onMore={builder.addOne}
              />
            </div>
            {pane === "missing" && (
              <MissingCards
                needs={needs}
                status={ownedSummary}
                onCopy={() =>
                  copy(
                    listOf(
                      needs.cards.map(({ card, missing }) => ({
                        card,
                        quantity: missing,
                      })),
                    ),
                    "Missing list copied. Paste it anywhere.",
                  )
                }
              />
            )}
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
      {pair && (
        <PairSheet
          pair={pair}
          onKeep={(card) => keepOneOf(pair, card)}
          onClose={() => setPair(undefined)}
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
