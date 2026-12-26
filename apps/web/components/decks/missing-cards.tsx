"use client";

import { type DeckNeeds, formatUsd } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import type { ReactNode } from "react";
import { Button } from "../button";
import { MiniPicture } from "./card-line";
import { cardsText } from "./wording";

type MissingCardsProps = {
  needs: DeckNeeds<CatalogCard>;
  /** Shown while the collection isn't checked yet. */
  status: ReactNode;
  onCopy: () => void;
};

/** What to buy to finish the deck, and what it costs. */
export const MissingCards = ({ needs, status, onCopy }: MissingCardsProps) => {
  const { needed, missing, unpriced, costCents, cards } = needs;

  if (!needs.isComplete) return <Section>{status}</Section>;
  if (missing === 0) {
    return (
      <Section>
        <p className="text-ink-muted">
          {needed === 0
            ? "The cards you add and don’t own show up here."
            : "You own every card in this deck."}
        </p>
      </Section>
    );
  }

  return (
    <Section>
      <p className="-mt-3 text-ink-muted">
        Everything this deck needs that isn’t in your collection.
      </p>
      {costCents !== null && (
        <div className="rounded-[22px] bg-panel px-5.5 py-4.5">
          <p className="font-semibold">
            {cardsText(missing - unpriced)}{" "}
            {missing - unpriced === 1 ? "costs" : "cost"} about
          </p>
          <p className="display text-[34px] tabular-nums">
            {formatUsd(costCents)}
          </p>
          <p className="text-[15px] text-ink-muted">
            Using the cheapest printing of each card
          </p>
        </div>
      )}
      {unpriced > 0 && (
        <p className="rounded-[22px] bg-loss px-5.5 py-4.5">
          <strong>
            {cardsText(unpriced)} {unpriced === 1 ? "has" : "have"} no price
            yet.
          </strong>
          {costCents !== null && " The total leaves them out."}
        </p>
      )}
      <div className="grid">
        <Button variant="secondary" onClick={onCopy}>
          Copy missing list
        </Button>
      </div>
      <ul>
        {cards.map((entry) => (
          <li
            key={entry.card.number}
            className="flex items-center gap-2.5 border-line py-3 not-last:border-b-2 last:pb-0 min-[69rem]:gap-3.5"
          >
            <MiniPicture imageUrl={entry.card.imageUrl} />
            <div className="min-w-0 flex-1">
              <p className="leading-tight font-bold wrap-anywhere">
                {entry.card.name}
              </p>
              <p className="text-[15px] text-ink-muted">{entry.card.number}</p>
              <p className="text-[15px] text-ink-muted">
                Own {entry.owned} of {entry.needed}
              </p>
            </div>
            <div className="grid flex-none justify-items-end gap-0.5">
              <p className="display text-[19px]">
                <span aria-hidden="true">x{entry.missing}</span>
                <span className="sr-only">{entry.missing} missing</span>
              </p>
              {entry.costCents === null ? (
                <p className="inline-flex min-h-7 items-center rounded-full bg-neutral px-2.5 text-sm font-extrabold whitespace-nowrap">
                  No price yet
                </p>
              ) : (
                <p className="text-[15px] text-ink-muted tabular-nums">
                  {formatUsd(entry.costCents)}
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
};

type SectionProps = { children: ReactNode };

const Section = ({ children }: SectionProps) => (
  <section
    aria-labelledby="missing-cards"
    className="grid grid-cols-[minmax(0,1fr)] gap-4"
  >
    <h2 id="missing-cards" className="display text-[21px] md:text-2xl">
      Missing cards
    </h2>
    {children}
  </section>
);
