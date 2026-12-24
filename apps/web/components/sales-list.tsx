import {
  PRICE_DAYS,
  type PriceSummary,
  daysBetween,
  formatRecentDate,
  formatUsd,
} from "@poniglif/core";
import { Box, BoxHeading } from "./box";

type ListedSale = PriceSummary<{
  id: string;
  priceCents: number;
  soldOn: string;
}>["sales"][number];

type SalesProps = {
  sales: ListedSale[];
  today: string;
};

const Sales = ({ sales, today }: SalesProps) => (
  <ul className="-my-2 divide-y-2 divide-panel">
    {sales.map(({ id, soldOn, priceCents, isLeftOut }) => (
      <li
        key={id}
        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 py-2.25 whitespace-nowrap"
      >
        <time dateTime={soldOn}>{formatRecentDate(soldOn, today)}</time>
        <span className="ml-auto flex items-center gap-2.5">
          {isLeftOut && (
            <span className="inline-flex min-h-7.5 items-center rounded-full bg-neutral px-3 text-[15px] font-extrabold text-ink-muted">
              Left out
            </span>
          )}
          <span
            className={`display text-lg tabular-nums ${isLeftOut ? "text-ink-muted" : ""}`}
          >
            {formatUsd(priceCents)}
          </span>
        </span>
      </li>
    ))}
  </ul>
);

const explain = (counted: number) =>
  counted === 1
    ? "The Current Price is from the 1 sale that counts."
    : `The Current Price is the average of the ${counted} sales that count.`;

const Note = () => (
  <p className="text-[15px] text-ink-muted">
    A sale is left out when it’s more than 50% away from the usual price.
  </p>
);

/** The sales behind a card's price. Older ones are folded away. */
export const SalesList = ({ sales, today }: SalesProps) => {
  const isRecent = ({ soldOn }: ListedSale) =>
    daysBetween(soldOn, today) <= PRICE_DAYS;
  const recent = sales.filter(isRecent);
  const older = sales.filter((sale) => !isRecent(sale));
  const oldest = older.at(-1);

  if (recent.length === 0) {
    return (
      <Box>
        <BoxHeading>Older sales</BoxHeading>
        <p className="-mt-2 text-ink-muted">
          Nothing sold in the last {PRICE_DAYS} days.
        </p>
        <Sales sales={older} today={today} />
        <Note />
      </Box>
    );
  }

  return (
    <Box>
      <BoxHeading>Sales in the last {PRICE_DAYS} days</BoxHeading>
      <p className="-mt-2 text-ink-muted">
        {explain(recent.filter(({ isLeftOut }) => !isLeftOut).length)}
      </p>
      <Sales sales={recent} today={today} />
      <Note />
      {oldest && (
        <details>
          <summary className="min-h-11 cursor-pointer content-center rounded-lg font-bold underline-offset-3 hover:underline">
            Older sales, back to {formatRecentDate(oldest.soldOn, today)}
          </summary>
          <Sales sales={older} today={today} />
        </details>
      )}
    </Box>
  );
};
