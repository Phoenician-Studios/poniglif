import {
  DECK_SIZE,
  type DeckCheck,
  type DeckFormat,
  type DeckRules,
  countCards,
  formatDate,
  verdictOf,
} from "@poniglif/core";
import type { ReactNode } from "react";
import { OutsideLink } from "../account/text-link";
import type { Draft } from "./draft-store";
import { FormatField } from "./format-field";
import { Meter } from "./meter";
import { FIX_BUTTON, type Fixes, ProblemList } from "./problem-list";
import { misfitsIn } from "./use-deck-draft";
import { VerdictPill } from "./verdict-pill";
import { countText, thingsText } from "./wording";

const OFFICIAL_LIST = "https://en.onepiece-cardgame.com/rules/restriction/";

type DeckStatusProps = {
  draft: Draft;
  total: number;
  hasChanges: boolean;
  /** False until the page's buttons work. */
  isReady: boolean;
  check: DeckCheck;
  rules: DeckRules | undefined;
  today: string;
  fixes: Fixes;
  /** Goes below the bar, such as how much of the deck is owned. */
  children?: ReactNode;
  onPickFormat: (format: DeckFormat) => void;
  onTakeMisfits: () => void;
};

/** How full the deck is, and what to fix before it can be played. */
export const DeckStatus = ({
  draft,
  total,
  hasChanges,
  isReady,
  check,
  rules,
  today,
  fixes,
  children,
  onPickFormat,
  onTakeMisfits,
}: DeckStatusProps) => {
  const { problems, unchecked } = check;
  const misfits = misfitsIn(draft.cards, draft.leader);

  return (
    <section
      aria-label="Deck status"
      className="grid animate-rise grid-cols-[minmax(0,1fr)] gap-3.5 rounded-box bg-surface px-5 py-6 md:px-6 min-[69rem]:px-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-4.5 gap-y-1">
        <p className="display text-[32px]">{countText(total)}</p>
        <VerdictPill
          verdict={problems.length > 0 ? "not-legal" : verdictOf(check)}
        >
          {thingsText(problems.length)}
        </VerdictPill>
      </div>
      <Meter share={total / DECK_SIZE} color="fill-primary" isTall />
      {children}
      {hasChanges && (
        <p className="text-[15px] font-semibold text-ink-muted">
          You have changes that aren’t saved yet.
        </p>
      )}
      <FormatField
        format={draft.format}
        rules={rules}
        today={today}
        isDisabled={!isReady}
        onPick={onPickFormat}
      />
      {problems.length > 0 && (
        <ProblemList problems={problems} draft={draft} fixes={fixes} />
      )}
      {misfits.length > 1 && (
        <div>
          <button type="button" onClick={onTakeMisfits} className={FIX_BUTTON}>
            Take out all {countCards(misfits)} that don’t fit
          </button>
        </div>
      )}
      {unchecked.length > 0 && (
        <div className="rounded-[18px] bg-panel px-3.5 py-2.75">
          <h2 className="font-extrabold">What we couldn’t check</h2>
          <ul className="text-[15px]">
            {unchecked.map(({ kind, reason }) => (
              <li key={kind}>{reason}</li>
            ))}
          </ul>
        </div>
      )}
      <p className="text-[15px] text-ink-muted">
        {rules &&
          `Official rules last checked ${formatDate(rules.checkedOn)}. `}
        <OutsideLink href={OFFICIAL_LIST}>See the official list</OutsideLink>
      </p>
    </section>
  );
};
