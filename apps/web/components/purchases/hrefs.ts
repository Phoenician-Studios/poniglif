import { cardHref } from "../card-href";

/** The form for one purchase, or for a new one. */
export const purchaseHref = (printingId: string, purchaseId = "new") =>
  `${cardHref(printingId)}/purchases/${encodeURIComponent(purchaseId)}`;
