import { type Holding, formatSignedUsd, formatUsd } from "@poniglif/core";

/** There may still be a last known price, which the page shows. */
export const NO_PRICE = "No price now";

type HoldingSummaryProps = {
  holding: Holding;
  /** The Current Price of one copy, or null when there is none. */
  priceCents: number | null;
};

const profitText = (value: number | null, costCents: number | null) => {
  if (value === null) return NO_PRICE;
  return costCents === null
    ? "No Cost yet"
    : formatSignedUsd(value - costCents);
};

/** What a collector owns of one printing. Shows nothing if they own none. */
export const HoldingSummary = ({
  holding: { copies, costCents },
  priceCents,
}: HoldingSummaryProps) => {
  if (copies === 0) return null;

  const value = priceCents === null ? null : priceCents * copies;
  const facts = [
    { name: "Copies", text: copies.toLocaleString("en-US") },
    { name: "Value", text: value === null ? NO_PRICE : formatUsd(value) },
    {
      name: "Cost",
      text: costCents === null ? "Unknown" : formatUsd(costCents),
    },
    { name: "Profit", text: profitText(value, costCents) },
  ];

  return (
    <dl className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      {facts.map(({ name, text }) => (
        <div key={name} className="min-w-0 rounded-[20px] bg-panel px-4 py-3.5">
          <dt className="text-sm text-ink-muted">{name}</dt>
          <dd className="display mt-1 text-[clamp(16px,5.1vw,20px)] wrap-anywhere tabular-nums xl:text-[clamp(16px,1.5vw,20px)]">
            {text}
          </dd>
        </div>
      ))}
    </dl>
  );
};
