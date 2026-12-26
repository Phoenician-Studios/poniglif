"use client";

import type { CatalogCard } from "@poniglif/db";
import { type ReactNode, useEffect, useRef } from "react";
import { TextButton } from "../account/text-link";
import { Button } from "../button";
import type { FoundCards } from "./use-card-search";

const CARDS_PER_PAGE = 24; // What the API gives at once.

type FoundCardsListProps = {
  found: FoundCards;
  /** Such as "12 cards". */
  countOf: (total: number) => string;
  /** What to try when nothing matches. */
  emptyText: string;
  className: string;
  children: (card: CatalogCard) => ReactNode;
};

/** The cards a search found, with a button for more. */
export const FoundCardsList = ({
  found: { cards, total, isLoading, hasFailed, tryAgain, showMore },
  countOf,
  emptyText,
  className,
  children,
}: FoundCardsListProps) => {
  const list = useRef<HTMLUListElement>(null);
  const firstNew = useRef<number>(undefined);
  const left = (total ?? 0) - cards.length;

  // The button may be gone, so the keyboard goes on with the new cards.
  useEffect(() => {
    if (firstNew.current === undefined || cards.length <= firstNew.current) {
      return;
    }
    list.current?.children[firstNew.current]
      ?.querySelector("button")
      ?.focus({ preventScroll: true });
    firstNew.current = undefined;
  }, [cards.length]);

  return (
    <div aria-busy={isLoading} className="grid gap-3">
      <p role="status" className="font-extrabold">
        {hasFailed
          ? "The cards didn’t load. Check your connection."
          : total === undefined
            ? "Looking for cards…"
            : countOf(total)}
      </p>
      {hasFailed && (
        <div>
          <TextButton onClick={tryAgain}>Try again</TextButton>
        </div>
      )}
      {total === 0 && !isLoading && !hasFailed && <p>{emptyText}</p>}
      {!hasFailed && (
        <ul
          ref={list}
          className={`transition-opacity ${isLoading ? "opacity-50" : ""} ${className}`}
        >
          {cards.map((card) => (
            <li key={card.number} className="min-w-0">
              {children(card)}
            </li>
          ))}
        </ul>
      )}
      {left > 0 && !hasFailed && (
        <div className="grid">
          <Button
            variant="secondary"
            disabled={isLoading}
            onClick={() => {
              firstNew.current = cards.length;
              void showMore();
            }}
          >
            Show {Math.min(left, CARDS_PER_PAGE)} more
          </Button>
        </div>
      )}
    </div>
  );
};
