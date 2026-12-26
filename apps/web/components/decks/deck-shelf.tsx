"use client";

import { DECK_SIZE, countCards } from "@poniglif/core";
import type { SavedDeck } from "@poniglif/db";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { CopyResult, RenameResult } from "../../server/deck-actions";
import { ButtonLink } from "../button";
import { CardPicture } from "../card-picture";
import { CardCaption } from "../card-tile";
import { DeckMenu } from "./deck-menu";
import { DeckNote, type Note } from "./deck-note";
import { DeleteDeck } from "./delete-deck";
import { forgetDraft } from "./draft-store";
import { deckHref } from "./hrefs";
import { CopyIcon, PencilIcon, TrashIcon } from "./icons";
import { RenameDeck } from "./rename-deck";
import { countText } from "./wording";

type Named = Pick<SavedDeck, "id" | "name">;

type DeckShelfProps = {
  decks: SavedDeck[];
  rename: (id: string, name: string) => Promise<RenameResult>;
  copy: (id: string) => Promise<CopyResult>;
  remove: (id: string) => Promise<void>;
};

/** Every deck a collector has, and what they can do with each. */
export const DeckShelf = ({ decks, rename, copy, remove }: DeckShelfProps) => {
  const [note, setNote] = useState<Note>();
  const [sheet, setSheet] = useState<{
    kind: "rename" | "delete";
    deck: Named;
  }>();
  const [isCopying, startCopying] = useTransition();
  const closeSheet = () => setSheet(undefined);

  const makeCopy = (deck: Named) => {
    if (isCopying) return;
    startCopying(async () => {
      try {
        const result = await copy(deck.id);
        setNote(
          result.outcome === "copied"
            ? {
                text: `${deck.name} copied.`,
                action: {
                  name: "Rename the copy",
                  run: () => setSheet({ kind: "rename", deck: result }),
                },
              }
            : { text: `${deck.name} is gone. It was deleted somewhere else.` },
        );
      } catch (error) {
        unstable_rethrow(error); // Going to another page, such as sign in.
        setNote({
          text: `${deck.name} wasn’t copied. Check your connection and try again.`,
        });
      }
    });
  };

  return (
    <>
      <div className="mb-4.5 empty:hidden md:mb-6.5">
        <DeckNote note={note} />
      </div>
      <ul className="grid gap-4.5 md:grid-cols-2 md:gap-6.5 min-[69rem]:grid-cols-3">
        {decks.map((deck) => (
          <li key={deck.id} className="min-w-0 animate-rise">
            <DeckBox
              deck={deck}
              onRename={() => setSheet({ kind: "rename", deck })}
              onCopy={() => makeCopy(deck)}
              onDelete={() => setSheet({ kind: "delete", deck })}
            />
          </li>
        ))}
      </ul>
      {sheet?.kind === "rename" && (
        <RenameDeck
          name={sheet.deck.name}
          onClose={closeSheet}
          rename={async (name) => {
            const result = await rename(sheet.deck.id, name);
            if (result.outcome === "invalid") {
              return { error: result.errors.name };
            }
            if (result.outcome === "missing") return { outcome: "missing" };
            setNote({ text: `Renamed to ${name}.` });
          }}
        />
      )}
      {sheet?.kind === "delete" && (
        <DeleteDeck
          name={sheet.deck.name}
          onClose={closeSheet}
          remove={async () => {
            await remove(sheet.deck.id);
            forgetDraft(sheet.deck.id);
            setNote({ text: `${sheet.deck.name} deleted.` });
            closeSheet();
            // The deck's own button is gone, and the keyboard would be lost.
            document.getElementById("content")?.focus({ preventScroll: true });
          }}
        />
      )}
    </>
  );
};

type DeckBoxProps = {
  deck: SavedDeck;
  onRename: () => void;
  onCopy: () => void;
  onDelete: () => void;
};

const DeckBox = ({ deck, onRename, onCopy, onDelete }: DeckBoxProps) => {
  const { id, name, leader, cards } = deck;
  const count = countCards(cards);
  const isFinished = count === DECK_SIZE && leader !== null;

  return (
    <article className="grid h-full content-between gap-5 rounded-box bg-surface p-5 md:p-6.5">
      <div className="flex gap-4.5">
        <div className="w-24 flex-none md:w-28">
          <CardPicture
            imageUrl={leader?.imageUrl ?? null}
            description={
              leader ? `${leader.name}, ${leader.number}` : "a Leader"
            }
            cardNumber={leader?.number ?? "?"}
            isFoil={false}
          >
            <div aria-hidden="true">
              <CardCaption
                printing={{
                  name: leader?.name ?? "No Leader",
                  cardNumber: leader?.number ?? "",
                  rarity: "",
                }}
              />
            </div>
          </CardPicture>
        </div>
        <div className="grid min-w-0 content-start justify-items-start gap-2">
          <h2 className="display text-[22px] wrap-anywhere md:text-2xl">
            {name}
          </h2>
          <p className="wrap-anywhere text-ink-muted">
            {leader ? `${leader.name}, ${leader.number}` : "No Leader yet"}
          </p>
          <p className="inline-flex min-h-7.5 items-center rounded-full bg-neutral px-3 text-[15px] font-extrabold whitespace-nowrap">
            {isFinished ? countText(count) : `Draft, ${countText(count)}`}
          </p>
        </div>
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
        <ButtonLink
          variant="secondary"
          href={deckHref(id)}
          aria-label={`${isFinished ? "Open deck" : "Keep building"}, ${name}`}
        >
          {isFinished ? "Open deck" : "Keep building"}
        </ButtonLink>
        <DeckMenu
          label={`More for ${name}`}
          actions={[
            { name: "Rename", icon: <PencilIcon />, run: onRename },
            { name: "Make a copy", icon: <CopyIcon />, run: onCopy },
            { name: "Delete", icon: <TrashIcon />, run: onDelete },
          ]}
        />
      </div>
    </article>
  );
};
