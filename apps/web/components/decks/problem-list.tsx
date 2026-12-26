"use client";

import type { DeckProblem } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import type { Draft } from "./draft-store";

export const FIX_BUTTON =
  "min-h-11 flex-none rounded-full border-2 border-ink bg-surface px-3.75 text-[15px] font-extrabold whitespace-nowrap transition duration-250 ease-spring hover:-translate-y-0.5 hover:bg-ink hover:text-white";

/** What the buttons beside the problems do. */
export type Fixes = {
  addCards: () => void;
  pickLeader: () => void;
  keepOnly: (card: CatalogCard, quantity: number) => void;
  choose: (pair: CatalogCard[]) => void;
};

type Fix = { name: string; label: string; run: () => void };

/** Nothing when only the collector can tell what to do. */
const fixFor = (
  { kind, title, cardNumbers, keep }: DeckProblem,
  { leader, cards }: Draft,
  fixes: Fixes,
): Fix | undefined => {
  if (kind === "no-leader") {
    return { name: "Pick", label: title, run: fixes.pickLeader };
  }
  if (kind === "deck-size") {
    return title.startsWith("Add")
      ? { name: "Add cards", label: title, run: fixes.addCards }
      : undefined;
  }
  if (kind === "banned-pair") {
    const pair = cardNumbers.flatMap(
      (number) =>
        [leader, ...cards.map(({ card }) => card)].find(
          (card) => card?.number === number,
        ) ?? [],
    );
    return {
      name: "Choose",
      label: `Choose between ${pair.map(({ name }) => name).join(" and ")}`,
      run: () => fixes.choose(pair),
    };
  }

  const [number] = cardNumbers;
  if (leader?.number === number) {
    return { name: "Change", label: "Change Leader", run: fixes.pickLeader };
  }
  const entry = cards.find(({ card }) => card.number === number);
  if (!entry || keep === null) return undefined;
  const extra = entry.quantity - keep;
  return {
    name: keep === 0 ? "Take out" : `Take out ${extra}`,
    label:
      keep === 0
        ? `Take out every ${title}, ${number}`
        : `Take out ${extra} ${title}, ${number}`,
    run: () => fixes.keepOnly(entry.card, keep),
  };
};

type ProblemListProps = {
  problems: DeckProblem[];
  draft: Draft;
  fixes: Fixes;
};

/** Everything that's wrong with a deck, each with a way to fix it. */
export const ProblemList = ({ problems, draft, fixes }: ProblemListProps) => (
  <ul aria-label="What to fix" className="grid gap-2">
    {problems.map((problem) => {
      const { kind, title, reason, cardNumbers } = problem;
      const fix = fixFor(problem, draft, fixes);

      return (
        <li
          key={[kind, ...cardNumbers, reason].join()}
          className="flex animate-rise items-center gap-3 rounded-[18px] bg-problem/60 py-2.75 pr-2.5 pl-3.5 max-[345px]:flex-wrap"
        >
          <svg
            viewBox="0 0 22 22"
            aria-hidden="true"
            className="size-5.5 flex-none max-[345px]:hidden"
          >
            <circle cx="11" cy="11" r="11" className="fill-danger" />
            <path
              d="M11 5.5v6.5M11 16v.1"
              strokeLinecap="round"
              className="stroke-white stroke-[2.8]"
            />
          </svg>
          <div className="min-w-0 flex-1 max-[345px]:basis-full">
            <p className="leading-tight font-extrabold wrap-anywhere">
              {title}{" "}
              {cardNumbers.length === 1 && (
                <span className="font-semibold whitespace-nowrap text-ink-muted">
                  {cardNumbers[0]}
                </span>
              )}
            </p>
            <p className="text-[15px]">{reason}</p>
          </div>
          {fix && (
            <button
              type="button"
              aria-label={fix.label}
              onClick={fix.run}
              className={FIX_BUTTON}
            >
              {fix.name}
            </button>
          )}
        </li>
      );
    })}
  </ul>
);
