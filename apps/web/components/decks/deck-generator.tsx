"use client";

import { type DeckRules, PLAY_STYLES } from "@poniglif/core";
import type { CatalogCard, DeckContents } from "@poniglif/db";
import { useRouter } from "next/navigation";
import {
  type FormEvent,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import type { AcceptResult } from "../../server/deck-actions";
import type { Suggestion } from "../../server/deck-suggestion";
import { Field } from "../account/fields";
import { TextButton } from "../account/text-link";
import { useIsReady } from "../account/use-is-ready";
import { Box } from "../box";
import { Button } from "../button";
import { CardOutlines } from "../messages";
import { Choice } from "../purchases/choice";
import { Toast } from "../purchases/toast";
import { MiniPicture } from "./card-line";
import { FormatField } from "./format-field";
import { LeaderSheet } from "./leader-sheet";
import { NoDeck } from "./no-deck";
import { SuggestedDeck } from "./suggested-deck";
import {
  type SuggestionChoices,
  budgetCentsOf,
  suggestionHref,
} from "./suggestion-choices";
import { STYLES } from "./suggestion-wording";

const USES = [
  {
    onlyOwned: false,
    name: "Mine first",
    about: "Then others, up to a budget",
  },
  { onlyOwned: true, name: "Only mine", about: "Nothing to buy" },
];

type DeckGeneratorProps = {
  /** The ones in the address, which the suggestion is for. */
  choices: SuggestionChoices;
  /** The Leader in the address, if there is one. */
  leader: CatalogCard | undefined;
  /** A few to pick from, with the one in the address. */
  leaders: CatalogCard[];
  /** Undefined until someone asks for a deck. */
  suggestion: Suggestion | undefined;
  rules: DeckRules | undefined;
  today: string;
  accept: (contents: DeckContents) => Promise<AcceptResult>;
};

/** The form to ask for a deck, with the deck beside it. */
export const DeckGenerator = ({
  choices: made,
  leader: madeLeader,
  leaders: firstLeaders,
  suggestion,
  rules,
  today,
  accept,
}: DeckGeneratorProps) => {
  const router = useRouter();
  const isReady = useIsReady();
  const [isAsking, startAsking] = useTransition();
  const [leaders, setLeaders] = useState(firstLeaders);
  /** The form starts with the first Leader. */
  const start = {
    ...made,
    leaderNumber: made.leaderNumber ?? firstLeaders[0]?.number,
  };
  const [choices, setChoices] = useState(start);
  const [showsErrors, setShowsErrors] = useState(true);
  const [isPicking, setIsPicking] = useState(false);
  const madeHref = suggestionHref(made);
  const [lastHref, setLastHref] = useState(madeHref);
  const result = useRef<HTMLDivElement>(null);
  const hasAsked = useRef(false);

  // Another address, such as after "Try another" or the back button.
  if (madeHref !== lastHref) {
    setLastHref(madeHref);
    setLeaders(firstLeaders);
    setChoices(start);
  }

  /** On a phone the deck is below the form, so go there. */
  const showResult = () => {
    result.current?.focus({ preventScroll: true });
    result.current?.scrollIntoView({ block: "start" });
  };
  useEffect(() => {
    if (!hasAsked.current) return;
    hasAsked.current = false;
    showResult();
  }, [madeHref]);

  const ask = (wanted: SuggestionChoices) => {
    const href = suggestionHref(wanted);
    if (href === madeHref) return showResult();
    hasAsked.current = true;
    startAsking(() => router.push(href, { scroll: false }));
  };

  const change = (next: Partial<SuggestionChoices>) => {
    // Other choices start with their first deck.
    setChoices({ ...choices, ...next, variation: 0 });
    if ("budget" in next) setShowsErrors(false);
  };

  const pickLeader = (leader: CatalogCard) => {
    if (!leaders.some(({ number }) => number === leader.number)) {
      setLeaders([leader, ...leaders.slice(0, -1)]);
    }
    change({ leaderNumber: leader.number });
  };

  const isBudgetWrong = budgetCentsOf(choices) === undefined;
  const leader = leaders.find(({ number }) => number === choices.leaderNumber);
  const isStale =
    suggestion !== undefined &&
    suggestionHref({ ...choices, variation: 0 }) !==
      suggestionHref({ ...made, variation: 0 });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setShowsErrors(true);
    if (isBudgetWrong) {
      event.currentTarget
        .querySelector<HTMLInputElement>("[name=budget]")
        ?.focus();
    } else ask({ ...choices, variation: isStale ? 0 : choices.variation });
  };

  return (
    <div className="page-width grid grid-cols-[minmax(0,1fr)] items-start gap-4.5 pt-1.5 md:gap-6.5 md:pt-7.5 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
      <Box>
        <form
          noValidate
          onSubmit={submit}
          className="grid grid-cols-[minmax(0,1fr)] gap-6"
        >
          {leaders.length === 0 ? (
            <p>No Leaders are loaded yet, so there’s no deck to make.</p>
          ) : (
            <fieldset className="grid min-w-0 gap-2.25">
              <legend className="mb-2.25 font-bold">Leader</legend>
              {leaders.map(({ number, name, imageUrl }) => (
                <Choice
                  key={number}
                  name="leader"
                  value={number}
                  checked={number === choices.leaderNumber}
                  onChange={() => change({ leaderNumber: number })}
                >
                  <span className="flex items-center gap-3">
                    <MiniPicture imageUrl={imageUrl} />
                    <TwoLines name={name} about={number} />
                  </span>
                </Choice>
              ))}
              <div>
                <TextButton
                  disabled={!isReady}
                  onClick={() => setIsPicking(true)}
                >
                  See all Leaders
                </TextButton>
              </div>
            </fieldset>
          )}
          <fieldset className="grid min-w-0 gap-2.25">
            <legend className="mb-2.25 font-bold">How should it play?</legend>
            {PLAY_STYLES.map((style) => (
              <Choice
                key={style}
                name="style"
                value={style}
                checked={style === choices.style}
                onChange={() => change({ style })}
              >
                <TwoLines {...STYLES[style]} />
              </Choice>
            ))}
          </fieldset>
          <fieldset className="grid min-w-0 gap-2.25">
            <legend className="mb-2.25 font-bold">
              Which cards can it use?
            </legend>
            {USES.map(({ onlyOwned, name, about }) => (
              <Choice
                key={name}
                name="owned"
                value={String(onlyOwned)}
                checked={onlyOwned === choices.onlyOwned}
                onChange={() => change({ onlyOwned })}
              >
                <TwoLines name={name} about={about} />
              </Choice>
            ))}
          </fieldset>
          {!choices.onlyOwned && (
            <Field
              label="Budget for cards you don’t own, in $"
              name="budget"
              inputMode="decimal"
              autoComplete="off"
              hint="Leave it empty for no limit."
              error={
                showsErrors && isBudgetWrong
                  ? "Enter $0 or more, or leave it empty."
                  : undefined
              }
              value={choices.budget}
              onChange={({ target }) => change({ budget: target.value })}
            />
          )}
          <FormatField
            format={choices.format}
            rules={rules}
            today={today}
            isDisabled={!isReady}
            onPick={(format) => change({ format })}
          />
          <Button type="submit" disabled={!isReady || isAsking || !leader}>
            {isAsking ? "Generating…" : "Generate deck"}
          </Button>
        </form>
      </Box>
      <div
        ref={result}
        tabIndex={-1}
        role="region"
        aria-label="Your generated deck"
        aria-busy={isAsking}
        className="min-w-0 scroll-mt-4.5 outline-none"
      >
        <div className="*:not-empty:mb-4.5 md:*:not-empty:mb-6.5">
          <Toast>
            {isStale &&
              "You changed the options. Generate again to update this deck."}
          </Toast>
        </div>
        {suggestion?.outcome === "deck" && madeLeader && (
          <SuggestedDeck
            key={madeHref}
            deck={suggestion}
            leader={madeLeader}
            choices={made}
            isBusy={!isReady || isAsking}
            onAsk={ask}
            accept={accept}
          />
        )}
        {suggestion?.outcome === "none" && madeLeader && (
          <NoDeck
            lacks={suggestion.lacks}
            leader={madeLeader}
            choices={made}
            isBusy={!isReady || isAsking}
            onAsk={ask}
          />
        )}
        {!suggestion && (
          <Box>
            <div className="grid justify-items-center text-center">
              <CardOutlines mark="?" />
              <h2 className="display text-[26px] text-balance md:text-[32px]">
                Your deck shows up here
              </h2>
              <p className="mt-2 max-w-[42ch]">
                It’s a legal deck to start from, with the reason for each card.
                Nothing is saved until you say so.
              </p>
            </div>
          </Box>
        )}
      </div>
      {isPicking && (
        <LeaderSheet
          draft={{ leader: leader ?? null, cards: [] }}
          onPick={pickLeader}
          onClose={() => setIsPicking(false)}
        />
      )}
    </div>
  );
};

type TwoLinesProps = { name: string; about: string };

const TwoLines = ({ name, about }: TwoLinesProps) => (
  <span className="min-w-0">
    <span className="block leading-tight wrap-anywhere">{name}</span>{" "}
    <span className="block text-[15px] font-normal text-ink-muted">
      {about}
    </span>
  </span>
);
