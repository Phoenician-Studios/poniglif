import { DECK_SIZE, countCards } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import type { ReactNode } from "react";
import type { Draft } from "./draft-store";
import { Meter } from "./meter";
import { misfitsIn } from "./use-deck-draft";
import { colorsText, countText } from "./wording";

const TAKE_OUT =
  "min-h-11 flex-none rounded-full border-2 border-ink bg-surface px-3.75 text-[15px] font-extrabold whitespace-nowrap transition duration-250 ease-spring hover:-translate-y-0.5 hover:bg-ink hover:text-white";

type DeckStatusProps = {
  draft: Draft;
  total: number;
  hasChanges: boolean;
  /** Goes below the bar, such as how much of the deck is owned. */
  children?: ReactNode;
  onTakeAll: (card: CatalogCard) => void;
  onTakeMisfits: () => void;
};

/** How full the deck is, and the cards that don't fit its Leader. */
export const DeckStatus = ({
  draft: { leader, cards },
  total,
  hasChanges,
  children,
  onTakeAll,
  onTakeMisfits,
}: DeckStatusProps) => {
  const misfits = misfitsIn(cards, leader);

  return (
    <section
      aria-label="Deck status"
      className="grid animate-rise grid-cols-[minmax(0,1fr)] gap-3.5 rounded-box bg-surface px-5 py-6 md:px-6 min-[69rem]:px-8"
    >
      <p className="display text-[32px]">{countText(total)}</p>
      <Meter share={total / DECK_SIZE} color="fill-primary" isTall />
      {children}
      {hasChanges && (
        <p className="text-[15px] font-semibold text-ink-muted">
          You have changes that aren’t saved yet.
        </p>
      )}
      {leader && misfits.length > 0 && (
        <>
          <ul className="grid gap-2">
            {misfits.map(({ card }) => (
              <li
                key={card.number}
                className="flex animate-rise items-center gap-3 rounded-[18px] bg-problem/60 py-2.75 pr-2.5 pl-3.5 max-[345px]:flex-wrap"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-extrabold wrap-anywhere">{card.name}</p>
                  <p className="text-[15px]">
                    This card is {colorsText(card.colors)}. Your Leader is{" "}
                    {colorsText(leader.colors)}.
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Take out every ${card.name}, ${card.number}`}
                  onClick={() => onTakeAll(card)}
                  className={TAKE_OUT}
                >
                  Take out
                </button>
              </li>
            ))}
          </ul>
          {misfits.length > 1 && (
            <div>
              <button
                type="button"
                onClick={onTakeMisfits}
                className={TAKE_OUT}
              >
                Take out all {countCards(misfits)} that don’t fit
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
};
