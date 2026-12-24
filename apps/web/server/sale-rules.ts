import { formatDate, parseUsd } from "@poniglif/core";
import type { DisposalDetails, DisposalRefusal } from "@poniglif/db";
import { z } from "zod";
import {
  AMOUNT_FORMAT,
  HIGHEST_AMOUNT_CENTS,
  IN_THE_FUTURE,
  copiesCount,
  copiesOf,
  errorsIn,
  isNegative,
  pastDay,
  readWholeNumber,
  textOf,
} from "./purchase-rules";

/*
 * The rules for a sale a collector made, shared by the forms and the API. The
 * screens say "sale". The code says "disposal" where it could be confused with
 * the market sales that prices come from.
 */

const NEGATIVE = "This can’t be negative.";
const PICK_NEEDED = "Choose copies you own.";

const amount = z
  .int("Enter whole cents.")
  .min(0, NEGATIVE)
  .max(HIGHEST_AMOUNT_CENTS, "Enter $1,000,000 or less.");

const saleDetails = z.object({
  quantity: copiesCount,
  /** Per copy. */
  priceCents: amount,
  /** For the whole sale. */
  feeCents: amount,
  soldOn: pastDay,
  /** The purchase to sell copies from first. Without it, the oldest is. */
  firstPurchaseId: z.string(PICK_NEEDED).min(1, PICK_NEEDED).optional(),
}) satisfies z.ZodType<DisposalDetails>;

export const changedSale = saleDetails;

export const newSale = saleDetails.extend({
  printingId: z.string("Choose a card.").min(1, "Choose a card."),
  feeCents: amount.default(0),
});

export type SaleField = keyof DisposalDetails;
export type SaleErrors = Partial<Record<SaleField, string>>;

const readAmount = (
  text: string,
  name: string,
): { cents: number } | { error: string } => {
  if (!text) return { error: `Enter ${name}, or 0.` };
  if (isNegative(text)) return { error: NEGATIVE };
  const cents = parseUsd(text);
  return cents === undefined ? { error: AMOUNT_FORMAT } : { cents };
};

type SaleForm =
  | { details: DisposalDetails; errors?: undefined }
  | { details?: undefined; errors: SaleErrors };

/** Checks a form with the same schema as the API. */
export const readSaleForm = (form: FormData): SaleForm => {
  const price = readAmount(textOf(form, "priceCents"), "the price");
  const fees = readAmount(textOf(form, "feeCents"), "the fees");
  const soldOn = textOf(form, "soldOn");
  // The browser knows which day it is for the collector, the server doesn't.
  const today = z.iso.date().safeParse(textOf(form, "today")).data;

  const result = saleDetails.safeParse({
    quantity: readWholeNumber(textOf(form, "quantity")),
    priceCents: "cents" in price ? price.cents : 0,
    feeCents: "cents" in fees ? fees.cents : 0,
    soldOn,
    firstPurchaseId: textOf(form, "firstPurchaseId") || undefined,
  });
  const errors: SaleErrors = {
    ...(result.error && errorsIn(result.error)),
    ...("error" in price && { priceCents: price.error }),
    ...("error" in fees && { feeCents: fees.error }),
  };
  if (!errors.soldOn && today && soldOn > today) errors.soldOn = IN_THE_FUTURE;

  return result.success && Object.keys(errors).length === 0
    ? { details: result.data }
    : { errors };
};

/** Why the copies owned don't allow a sale, next to the field to change. */
export const errorsFromCopies = (
  refusal: DisposalRefusal,
  quantity: number,
  /** A sale that's being changed has given its copies back first. */
  isChange = false,
): SaleErrors => {
  switch (refusal.outcome) {
    case "not-enough": {
      const { ownedQuantity } = refusal;
      return {
        quantity:
          ownedQuantity === 0
            ? "You don’t own a copy to sell."
            : `You ${isChange ? "had" : "own"} ${copiesOf(ownedQuantity)}, so you can’t sell ${quantity}.`,
      };
    }
    case "before-purchase":
      return {
        soldOn: `You bought a copy in this sale on ${formatDate(refusal.purchasedOn)}, so it can’t be sold before that.`,
      };
    case "no-such-copies":
      return {
        firstPurchaseId: "You don’t have those copies any more. Pick others.",
      };
  }
};
