import {
  type CollectionSort,
  formatSignedUsd,
  formatUsd,
} from "@poniglif/core";
import type { HoldingDetails } from "../../server/collection-details";
import { cardHref } from "../card-href";
import { CardTile } from "../card-tile";
import { GainPill } from "../gain-pill";
import { NO_PRICE } from "../purchases/holding-summary";

type HoldingTileProps = {
  holding: Pick<
    HoldingDetails,
    | "printing"
    | "copies"
    | "costCents"
    | "priceCents"
    | "valueCents"
    | "gainCents"
  >;
  /** Where in the collection it is, so the card's page can lead back. */
  from: { sort: CollectionSort; page: number };
};

/** One card someone owns, with what it cost and what it's worth. */
export const HoldingTile = ({
  holding: { printing, copies, costCents, priceCents, valueCents, gainCents },
  from,
}: HoldingTileProps) => {
  const each =
    priceCents !== null && copies > 1 ? `${formatUsd(priceCents)} each` : null;
  const cost =
    costCents === null ? "Cost unknown" : `Cost ${formatUsd(costCents)}`;
  const noGain = valueCents === null ? NO_PRICE : "No Cost yet";
  const gain =
    gainCents === null ? null : `Gain or loss ${formatSignedUsd(gainCents)}`;

  return (
    <CardTile
      printing={printing}
      quantity={copies}
      price={valueCents === null ? NO_PRICE : formatUsd(valueCents)}
      href={cardHref(printing.id, from)}
      moreLabel={[each, cost, gain].filter(Boolean).join(", ")}
      more={
        <>
          <p className="mt-2 mb-2.25 text-sm font-semibold tabular-nums md:text-[15px]">
            {each && (
              <>
                {each}
                <br />
              </>
            )}
            {cost}
          </p>
          <GainPill cents={gainCents}>
            {gainCents === null ? noGain : undefined}
          </GainPill>
        </>
      }
    />
  );
};
