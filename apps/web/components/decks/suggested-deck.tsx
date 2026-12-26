"use client";

import { averageCost, formatUsd } from "@poniglif/core";
import type { CatalogCard, DeckContents } from "@poniglif/db";
import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import type { AcceptResult } from "../../server/deck-actions";
import type { SuggestedDeck as Deck } from "../../server/deck-suggestion";
import { Box, BoxHeading } from "../box";
import { Button, ButtonRow } from "../button";
import { CardPicture } from "../card-picture";
import { CardCaption, QuantityBadge } from "../card-tile";
import { CostCurve } from "./deck-numbers";
import { ownedText } from "./stock-wording";
import {
  HIGHEST_VARIATION,
  type SuggestionChoices,
} from "./suggestion-choices";
import { reasonText, suggestedNameOf } from "./suggestion-wording";
import { FORMAT_NAMES, cardsText } from "./wording";

type SuggestedDeckProps = {
  deck: Deck;
  leader: CatalogCard;
  choices: SuggestionChoices;
  isBusy: boolean;
  onAsk: (choices: SuggestionChoices) => void;
  accept: (contents: DeckContents) => Promise<AcceptResult>;
};

/** A deck that isn't saved yet, with the reason for each card. */
export const SuggestedDeck = ({
  deck: { cards, needs, owned, isRepeat },
  leader,
  choices,
  isBusy,
  onAsk,
  accept,
}: SuggestedDeckProps) => {
  const [problem, setProblem] = useState<string>();
  const [isSaving, startSaving] = useTransition();
  const name = suggestedNameOf(choices.style, leader);
  const average = averageCost(cards);
  const cost =
    needs.costCents === null && needs.missing > 0
      ? "No price"
      : formatUsd(needs.costCents ?? 0);

  const save = () =>
    startSaving(async () => {
      try {
        const { errors } = await accept({
          name,
          format: choices.format,
          leaderNumber: leader.number,
          cards: cards.map(({ card, quantity }) => ({
            number: card.number,
            quantity,
          })),
        });
        setProblem(`The deck isn’t saved. ${Object.values(errors)[0]}`);
      } catch (error) {
        unstable_rethrow(error); // Going to the saved deck, or to sign in.
        setProblem(
          "The deck isn’t saved. Check your connection and try again.",
        );
      }
    });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-4.5 md:gap-6.5">
      <Box>
        <div className="flex items-start gap-4.5 md:gap-5">
          <div className="w-24 flex-none md:w-29">
            <PlayedCard card={leader} />
          </div>
          <div className="min-w-0">
            <h2 className="display text-[22px] wrap-anywhere md:text-[28px]">
              {name}
            </h2>
            <p className="mt-1">
              50 cards and a Leader, ready to play in{" "}
              {FORMAT_NAMES[choices.format]}
            </p>
          </div>
        </div>
        <dl className="flex flex-wrap gap-1.5 md:gap-2.5">
          <Fact name="You own" value={`${needs.owned} of ${needs.needed}`} />
          <Fact name="The rest" value={cost} />
          <Fact name="Average play" value={average?.toFixed(1) ?? "–"} />
        </dl>
        {needs.costCents !== null && needs.unpriced > 0 && (
          <p className="text-[15px] text-ink-muted">
            {cardsText(needs.unpriced)} {needs.unpriced === 1 ? "has" : "have"}{" "}
            no price yet. The total leaves{" "}
            {needs.unpriced === 1 ? "it" : "them"} out.
          </p>
        )}
        <ButtonRow>
          <Button onClick={save} disabled={isBusy || isSaving}>
            {isSaving ? "Saving…" : "Save and edit"}
          </Button>
          <Button
            variant="secondary"
            disabled={
              isBusy || isSaving || choices.variation === HIGHEST_VARIATION
            }
            onClick={() =>
              onAsk({ ...choices, variation: choices.variation + 1 })
            }
          >
            Try another
          </Button>
        </ButtonRow>
        {isRepeat && (
          <p>
            That’s the same deck again. There’s little choice with these
            options, so change one to see other cards.
          </p>
        )}
        <div role="alert" className="font-bold text-danger empty:hidden">
          {problem}
        </div>
      </Box>
      <CostCurve cards={cards} />
      <Box>
        <div>
          <BoxHeading>Cards, and why each one is here</BoxHeading>
          <p className="mt-1 text-ink-muted">
            You can swap any of them when you edit the deck.
          </p>
        </div>
        <ul className="grid grid-cols-2 gap-x-4 gap-y-6 md:grid-cols-4 md:gap-x-5 lg:grid-cols-3 min-[69rem]:grid-cols-4">
          {cards.map(({ card, quantity, reason }) => (
            <li key={card.number} className="relative min-w-0">
              <PlayedCard card={card} />
              <QuantityBadge quantity={quantity} />
              <p className="mt-3 text-[15px] leading-tight font-bold wrap-anywhere">
                {reasonText({ reason, quantity })}
              </p>
              <p className="mt-0.75 text-[15px] text-ink-muted">
                {ownedText(owned[card.number] ?? 0, quantity)}
              </p>
            </li>
          ))}
        </ul>
      </Box>
    </div>
  );
};

type PlayedCardProps = { card: CatalogCard };

const PlayedCard = ({
  card: { name, number, cost, imageUrl },
}: PlayedCardProps) => (
  <CardPicture
    imageUrl={imageUrl}
    description={`${name}, ${number}`}
    cardNumber={number}
    isFoil={false}
  >
    <CardCaption
      printing={{
        name,
        cardNumber: number,
        rarity: cost === null ? "" : `Play ${cost}`,
      }}
    />
  </CardPicture>
);

type FactProps = { name: string; value: string };

const Fact = ({ name, value }: FactProps) => (
  <div className="flex-1 rounded-[18px] bg-panel px-2.5 py-2.5 whitespace-nowrap min-[69rem]:px-3.5">
    <dt className="text-[13px] text-ink-muted md:text-[15px]">{name}</dt>
    <dd className="display text-[17px] tabular-nums min-[69rem]:text-xl">
      {value}
    </dd>
  </div>
);
