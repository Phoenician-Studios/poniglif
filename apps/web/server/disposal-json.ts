import { saleProfitOf } from "@poniglif/core";
import type { DisposalRefusal, DisposalWithCopies } from "@poniglif/db";
import { refuse } from "./purchase-api";
import { errorsFromCopies } from "./sale-rules";

/** What the API shows of a disposal, with the profit it made. */
export const toDisposalJson = (disposal: DisposalWithCopies) => {
  const { profitCents, copiesWithoutCost } = saleProfitOf(disposal);
  const { id, printingId, quantity, priceCents, feeCents, soldOn, copies } =
    disposal;
  return {
    id,
    printingId,
    quantity,
    priceCents,
    feeCents,
    soldOn,
    copies: copies.map(({ purchaseId, quantity }) => ({
      purchaseId,
      quantity,
    })),
    realizedProfitCents: profitCents,
    copiesWithoutCost,
  };
};

export const disposalNotFound = () => refuse(404, "Sale not found.");

/** The copies owned don't allow what was asked. */
export const refuseCopies = (
  refusal: DisposalRefusal,
  quantity: number,
  isChange?: boolean,
) =>
  refuse(
    409,
    "The copies you own don’t allow this sale.",
    errorsFromCopies(refusal, quantity, isChange),
  );
