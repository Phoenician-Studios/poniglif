"use client";

import {
  type CardStock,
  MAIN_DECK_TYPES,
  type MainDeckType,
} from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import { useEffect, useState } from "react";
import { Field } from "../account/fields";
import { CardLine, QuantityStepper } from "./card-line";
import { FoundCardsList } from "./found-cards";
import { stockText } from "./stock-wording";
import { useCardSearch } from "./use-card-search";
import { TYPE_NAMES, cardsText, colorsText } from "./wording";

const PILL =
  "min-h-11 flex-auto rounded-full border-2 border-ink px-2 text-[15px] font-bold whitespace-nowrap aria-pressed:bg-ink aria-pressed:text-white max-[345px]:px-0.5 max-[345px]:text-[13px] md:px-1 md:text-sm min-[69rem]:flex-none min-[69rem]:px-4 min-[69rem]:text-[15px]";

type AddCardsProps = {
  leader: CatalogCard | null;
  quantityOf: (number: string) => number;
  stockOf: (number: string) => CardStock | undefined;
  /** Has the cards on the screen looked up in the collection. */
  askStock: (numbers: string[]) => void;
  onLess: (card: CatalogCard) => void;
  onMore: (card: CatalogCard) => void;
};

/** Finds cards that fit the Leader, and puts them in the deck. */
export const AddCards = ({
  leader,
  quantityOf,
  stockOf,
  askStock,
  onLess,
  onMore,
}: AddCardsProps) => {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<MainDeckType>();
  const [isOwned, setIsOwned] = useState(false);
  const found = useCardSearch({
    query,
    types: type ? [type] : MAIN_DECK_TYPES,
    colors: leader?.colors,
    isOwned,
  });
  const { cards } = found;

  useEffect(
    () => askStock(cards.map(({ number }) => number)),
    [askStock, cards],
  );

  const aboutOf = (number: string) => {
    const stock = stockOf(number);
    return stock && stockText(stock);
  };

  return (
    <section
      aria-labelledby="add-cards"
      className="grid grid-cols-[minmax(0,1fr)] gap-4"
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
      <label className="flex min-h-11 items-center gap-3 font-bold">
        <input
          type="checkbox"
          checked={isOwned}
          onChange={({ target }) => setIsOwned(target.checked)}
          className="size-6 flex-none accent-ink"
        />
        Only cards I own
      </label>
      <FoundCardsList
        found={found}
        countOf={cardsText}
        emptyText={
          isOwned
            ? "No cards match. Check the spelling, or include cards you don’t own."
            : "No cards match. Check the spelling, or choose All."
        }
        className="*:border-line *:py-2.75 *:not-last:border-b-2"
      >
        {(card) => (
          <CardLine card={card} about={aboutOf(card.number)}>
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
