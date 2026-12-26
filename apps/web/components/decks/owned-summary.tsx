import type { DeckNeeds } from "@poniglif/core";
import type { CatalogCard } from "@poniglif/db";
import { TextButton } from "../account/text-link";
import { needsText } from "./stock-wording";

type OwnedSummaryProps = {
  needs: DeckNeeds<CatalogCard>;
  hasLeader: boolean;
  hasFailed: boolean;
  onTryAgain: () => void;
};

/** One line on how much of the deck is in the collection. */
export const OwnedSummary = ({
  needs,
  hasLeader,
  hasFailed,
  onTryAgain,
}: OwnedSummaryProps) => {
  if (hasFailed) {
    return (
      <div>
        <p>We couldn’t check which of these cards you own.</p>
        <TextButton onClick={onTryAgain}>Check again</TextButton>
      </div>
    );
  }
  if (!needs.isComplete) {
    return <p className="text-ink-muted">Checking your collection…</p>;
  }
  if (needs.needed === 0) return null;

  const { before, cost, after } = needsText(needs, hasLeader);
  return (
    <p>
      {before}
      {cost && (
        <>
          {" "}
          <strong>{cost}</strong>
          {after}
        </>
      )}
    </p>
  );
};
