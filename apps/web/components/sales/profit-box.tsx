import { type SaleProfit, formatSignedUsd } from "@poniglif/core";
import { profitSteps } from "./wording";

const colorOf = (profitCents: number | null | undefined) => {
  if (!profitCents) return "bg-neutral";
  return profitCents > 0 ? "bg-gain" : "bg-loss";
};

type ProfitBoxProps = {
  /** Leave it out while the form isn't filled in. */
  profit?: SaleProfit;
};

/** What a sale makes, updated while someone fills in the form. */
export const ProfitBox = ({ profit }: ProfitBoxProps) => (
  <div
    aria-live="polite"
    className={`rounded-[22px] px-5.5 py-4.5 transition-colors duration-300 ${colorOf(profit?.profitCents)}`}
  >
    <p className="font-bold">Realized profit or loss</p>
    <p className="display mt-0.5 mb-1 text-[30px] tabular-nums md:text-[36px]">
      {profit?.profitCents === null
        ? "No Cost yet"
        : formatSignedUsd(profit?.profitCents ?? 0)}
    </p>
    <p>{profit ? profitSteps(profit) : "Fill in the fields above first."}</p>
  </div>
);
