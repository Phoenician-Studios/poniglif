"use client";

import { MAIN_DECK_TYPES, type MainDeckType } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import { useState } from "react";
import { Field } from "../account/fields";
import { CardLine, QuantityStepper } from "./card-line";
import { FoundCardsList } from "./found-cards";
import { useCardSearch } from "./use-card-search";
import { TYPE_NAMES, cardsText, colorsText } from "./wording";

const PILL =
  "min-h-11 flex-auto rounded-full border-2 border-ink px-2 text-[15px] font-bold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white max-[345px]:px-0.5 max-[345px]:text-[13px] md:text-sm min-[69rem]:flex-none min-[69rem]:px-4 min-[69rem]:text-[15px]";

type AddCardsProps = {
  leader: CatalogCard | null;
  quantityOf: (number: string) => number;
  onLess: (card: CatalogCard) => void;
  onMore: (card: CatalogCard) => void;
};

/** Finds cards that fit the Leader, and puts them in the deck. */
export const AddCards = ({
  leader,
  quantityOf,
  onLess,
  onMore,
}: AddCardsProps) => {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MainDeckType>();
  const found = useCardSearch({
    query,
    types: type ? [type] : MAIN_DECK_TYPES,
    colors: leader?.colors,
  });

  return (
    <section
      aria-labelledby="add-cards"
      className="grid animate-rise grid-cols-[minmax(0,1fr)] gap-4 rounded-box bg-surface px-5 py-6 md:px-6 min-[69rem]:px-8"
    >
      <div>
        <h2 id="add-cards" className="display text-[21px] md:text-2xl">
          Add cards
        </h2>
        <p className="mt-1 text-ink-muted">
          {leader
            ? `Only ${colorsText(leader.colors)} cards are listed, to fit your Leader.`
            : "Pick a Leader to list only the cards that fit."}
        </p>
      </div>
      <Field
        label="Card name or number"
        type="search"
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={100}
        value={query}
        onChange={({ target }) => setQuery(target.value)}
      />
      <div
        role="group"
        aria-label="Type"
        className="flex gap-1.5 max-[345px]:gap-1 min-[69rem]:gap-2"
      >
        {[undefined, ...MAIN_DECK_TYPES].map((option) => (
          <button
            key={option ?? "all"}
            type="button"
            aria-pressed={type === option}
            onClick={() => setType(option)}
            className={PILL}
          >
            {option ? TYPE_NAMES[option] : "All"}
          </button>
        ))}
      </div>
      <FoundCardsList
        found={found}
        countOf={cardsText}
        emptyText="No cards match. Check the spelling, or choose All."
        className="*:border-line *:py-2.75 *:not-last:border-b-2"
      >
        {(card) => (
          <CardLine card={card}>
            <QuantityStepper
              card={card}
              quantity={quantityOf(card.number)}
              onLess={() => onLess(card)}
              onMore={() => onMore(card)}
            />
          </CardLine>
        )}
      </FoundCardsList>
    </section>
  );
};
