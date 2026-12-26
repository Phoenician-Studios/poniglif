"use client";

import { countCards } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import { useState } from "react";
import { Field } from "../account/fields";
import { Sheet } from "../sheet";
import { MiniPicture } from "./card-line";
import type { Draft } from "./draft-store";
import { FoundCardsList } from "./found-cards";
import { useCardSearch } from "./use-card-search";
import { misfitsIn } from "./use-deck-draft";
import { colorsText } from "./wording";

const LEADERS = ["leader"];

type LeaderSheetProps = {
  draft: Pick<Draft, "leader" | "cards">;
  onPick: (leader: CatalogCard) => void;
  onClose: () => void;
};

export const LeaderSheet = ({ draft, onPick, onClose }: LeaderSheetProps) => {
  const [query, setQuery] = useState("");
  const found = useCardSearch({ query, types: LEADERS });
  const hasCards = draft.cards.length > 0;

  return (
    <Sheet
      title={draft.leader ? "Change Leader" : "Pick a Leader"}
      text={
        hasCards
          ? "Your cards stay in the deck. The ones that no longer fit get marked."
          : "Its colors decide which cards can go in your deck."
      }
      onClose={onClose}
    >
      <Field
        label="Leader name or number"
        type="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={100}
        value={query}
        onChange={({ target }) => setQuery(target.value)}
      />
      <FoundCardsList
        found={found}
        countOf={(count) => (count === 1 ? "1 Leader" : `${count} Leaders`)}
        emptyText="No Leaders match. Check the spelling."
        className="grid gap-2.5"
      >
        {(leader) => (
          <button
            type="button"
            aria-pressed={leader.number === draft.leader?.number}
            onClick={() => {
              onPick(leader);
              onClose();
            }}
            className="flex w-full items-center gap-3 rounded-[22px] border-3 border-outline px-3.5 py-2.25 text-left transition duration-300 ease-spring hover:translate-x-1.25 aria-pressed:border-ink"
          >
            <MiniPicture imageUrl={leader.imageUrl} />
            <span className="min-w-0 flex-1">
              <span className="block font-extrabold wrap-anywhere">
                {leader.name}
              </span>{" "}
              <span className="block text-[15px] text-ink-muted">
                {leader.number}, {colorsText(leader.colors)}
              </span>
            </span>{" "}
            {hasCards && (
              <FitPill misfits={countCards(misfitsIn(draft.cards, leader))} />
            )}
          </button>
        )}
      </FoundCardsList>
    </Sheet>
  );
};

type FitPillProps = { misfits: number };

const FitPill = ({ misfits }: FitPillProps) => (
  <span
    className={`inline-flex min-h-7.5 flex-none items-center rounded-full px-3 text-[15px] font-extrabold whitespace-nowrap max-[380px]:px-2 max-[380px]:text-sm ${misfits > 0 ? "bg-problem" : "bg-gain"}`}
  >
    {misfits > 0 ? `${misfits} won’t fit` : "All fit"}
  </span>
);
