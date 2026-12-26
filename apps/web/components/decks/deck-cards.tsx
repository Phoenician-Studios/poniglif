"use client";

import { MAIN_DECK_TYPES, countCards } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import type { ReactNode, Ref } from "react";
import { TextButton } from "../account/text-link";
import { CardLine, Flag, MiniPicture, QuantityStepper } from "./card-line";
import type { Draft } from "./draft-store";
import { type Flags } from "./flags";
import { TYPE_NAMES, colorsText } from "./wording";

type DeckCardsProps = {
  /** Takes the focus when the button that had it is gone. */
  ref: Ref<HTMLElement>;
  draft: Draft;
  /** What to mark cards with, by card number. */
  flags: Flags;
  onPickLeader: () => void;
  onLess: (card: CatalogCard) => void;
  onMore: (card: CatalogCard) => void;
};

/** Everything in the deck: its Leader, then its cards by type. */
export const DeckCards = ({
  ref,
  draft: { leader, cards },
  flags,
  onPickLeader,
  onLess,
  onMore,
}: DeckCardsProps) => (
  <section
    ref={ref}
    tabIndex={-1}
    aria-label="Cards in this deck"
    className="grid animate-rise grid-cols-[minmax(0,1fr)] gap-5 rounded-box bg-surface px-5 py-6 outline-none md:px-6 min-[69rem]:px-8"
  >
    <LeaderLine leader={leader} flag={leader && flags.get(leader.number)}>
      <TextButton onClick={onPickLeader}>
        {leader ? "Change" : "Pick a Leader"}
        {leader && <span className="sr-only"> Leader</span>}
      </TextButton>
    </LeaderLine>
    {cards.length === 0 && (
      <p className="text-ink-muted">
        No cards yet. The ones you add show up here.
      </p>
    )}
    {MAIN_DECK_TYPES.map((type) => {
      const ofType = cards.filter(({ card }) => card.type === type);
      const count = countCards(ofType);
      if (count === 0) return null;

      return (
        <div key={type}>
          <h2 className="font-extrabold">
            {count}{" "}
            {count === 1 ? TYPE_NAMES[type].slice(0, -1) : TYPE_NAMES[type]}
          </h2>
          <ul>
            {ofType.map(({ card, quantity }) => (
              <li
                key={card.number}
                className="border-line py-2.75 not-last:border-b-2 last:pb-0"
              >
                <CardLine card={card} flag={flags.get(card.number)}>
                  <QuantityStepper
                    card={card}
                    quantity={quantity}
                    onLess={() => onLess(card)}
                    onMore={() => onMore(card)}
                  />
                </CardLine>
              </li>
            ))}
          </ul>
        </div>
      );
    })}
  </section>
);

type LeaderLineProps = {
  leader: CatalogCard | null;
  flag?: string | null;
  children: ReactNode;
};

const LeaderLine = ({ leader, flag, children }: LeaderLineProps) => (
  <div className="flex items-center gap-3.5">
    <MiniPicture imageUrl={leader?.imageUrl ?? null} />
    <div className="min-w-0 flex-1">
      {leader ? (
        <>
          <p className="text-sm text-ink-muted">
            Leader, {colorsText(leader.colors)}
          </p>
          <p className="font-extrabold wrap-anywhere">{leader.name}</p>
          <p className="text-sm">{leader.number}</p>
          {flag && <Flag>{flag}</Flag>}
        </>
      ) : (
        <p className="font-extrabold">No Leader yet</p>
      )}
    </div>
    <div className="flex-none">{children}</div>
  </div>
);
