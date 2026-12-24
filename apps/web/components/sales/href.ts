import type { DisposalWithCopies } from "@poniglif/db";
import { cardHref } from "../card-href";

/** The form for one of the collector's own sales, or for a new one. */
export const saleHref = (printingId: string, saleId = "new") =>
  `${cardHref(printingId)}/sales/${encodeURIComponent(saleId)}`;

/** Where the first sale with copies from a purchase is, if there's one. */
export const firstSaleHref = (
  purchaseId: string,
  sales: readonly DisposalWithCopies[],
): string | undefined => {
  const [first] = sales
    .filter(({ copies }) =>
      copies.some((copy) => copy.purchaseId === purchaseId),
    )
    .sort((a, b) => a.soldOn.localeCompare(b.soldOn));
  return first && saleHref(first.printingId, first.id);
};
