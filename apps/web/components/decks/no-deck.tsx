import type { DeckLack } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import { Box } from "../box";
import { Button, ButtonLink, ButtonRow } from "../button";
import { CardOutlines } from "../messages";
import type { SuggestionChoices } from "./suggestion-choices";
import { lackText, noDeckText } from "./suggestion-wording";

/** The one change that helps the most, if there is one. */
export const wayOutOf = (
  lacks: DeckLack[],
  choices: SuggestionChoices,
): { name: string; choices: SuggestionChoices } | undefined => {
  const next = { ...choices, variation: 0 };
  if (
    lacks.some(({ kind }) => kind === "rules" || kind === "leader-not-legal")
  ) {
    return undefined;
  }
  if (choices.onlyOwned) {
    return { name: "Use other cards", choices: { ...next, onlyOwned: false } };
  }
  for (const lack of lacks) {
    if (lack.kind === "budget") {
      const dollars = String(Math.ceil(lack.cheapestCents / 100));
      return {
        name: `Raise it to $${dollars}`,
        choices: { ...next, budget: dollars },
      };
    }
    if (
      lack.kind === "leader-unpriced" ||
      (lack.kind === "cards" && lack.unpriced > 0)
    ) {
      return { name: "Drop the budget", choices: { ...next, budget: "" } };
    }
    if (
      lack.kind === "cards" &&
      lack.unchecked > 0 &&
      choices.format === "standard"
    ) {
      return { name: "Try Extra", choices: { ...next, format: "extra" } };
    }
  }
  return undefined;
};

type NoDeckProps = {
  lacks: DeckLack[];
  leader: CatalogCard;
  choices: SuggestionChoices;
  isBusy: boolean;
  onAsk: (choices: SuggestionChoices) => void;
};

/** Says what's missing for a legal deck, and offers a way to get one. */
export const NoDeck = ({
  lacks,
  leader,
  choices,
  isBusy,
  onAsk,
}: NoDeckProps) => {
  const wayOut = wayOutOf(lacks, choices);

  return (
    <Box>
      <div className="grid grid-cols-[minmax(0,1fr)] justify-items-center text-center">
        <div className="max-md:-my-8 max-md:scale-70">
          <CardOutlines mark="?" />
        </div>
        <h2 className="display text-[26px] text-balance md:text-[32px]">
          No legal deck this time
        </h2>
        <p className="mt-2">{noDeckText(lacks, choices.onlyOwned)}</p>
        <ul
          aria-label="What’s missing"
          className="mt-5 grid w-full max-w-120 gap-2 text-left"
        >
          {lacks.map((lack) => {
            const { amount, title, why } = lackText(
              lack,
              leader,
              choices.onlyOwned,
            );
            return (
              <li
                key={lack.kind}
                className="flex items-center gap-3.5 rounded-[18px] bg-panel px-3.5 py-2.75"
              >
                {amount && (
                  <span className="display min-w-11 flex-none text-[22px]">
                    {amount}
                  </span>
                )}{" "}
                <span className="min-w-0">
                  <strong className="block font-extrabold">{title}</strong>{" "}
                  <span className="block text-[15px] wrap-anywhere text-ink-muted">
                    {why}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
        <div className="mt-6 grid w-full justify-items-center max-[345px]:*:grid-flow-row!">
          <ButtonRow>
            {wayOut && (
              <Button disabled={isBusy} onClick={() => onAsk(wayOut.choices)}>
                {wayOut.name}
              </Button>
            )}
            <ButtonLink variant="secondary" href="/search">
              Add cards I own
            </ButtonLink>
          </ButtonRow>
        </div>
      </div>
    </Box>
  );
};
