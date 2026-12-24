import type { RealizedProfit, UnrealizedProfit } from "@poniglif/core";
import { GainPill } from "../gain-pill";

type TotalProps = { name: string; cents: number | null };

const Total = ({ name, cents }: TotalProps) => (
  <div className="flex min-w-0 flex-col items-start gap-1.5 rounded-2xl bg-white p-3 md:flex-row md:items-center md:gap-3 md:rounded-full md:py-2 md:pr-2 md:pl-5">
    <dt className="font-semibold">{name}</dt>
    <dd className="max-w-full">
      <GainPill cents={cents} />
    </dd>
  </div>
);

type ProfitTotalsProps = {
  unrealized: UnrealizedProfit;
  realized: RealizedProfit;
};

/** What a collector would make, and what they made. */
export const ProfitTotals = ({ unrealized, realized }: ProfitTotalsProps) => (
  <dl className="grid grid-cols-2 gap-2.5 md:flex md:flex-wrap">
    <Total name="Unrealized profit" cents={unrealized.profitCents} />
    <Total name="Realized profit" cents={realized.profitCents} />
  </dl>
);
