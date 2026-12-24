import { formatDate, latestDayAnywhere, parseUsd } from "@poniglif/core";
import {
  CARD_CONDITIONS,
  type PurchaseChange,
  type PurchaseDetails,
} from "@poniglif/db";
import { z } from "zod";

/* The rules for a purchase, shared by the forms and the API. */

const MOST_COPIES = 10_000;
export const HIGHEST_AMOUNT_CENTS = 100_000_000;

const COPIES_NEEDED = "Enter a whole number of 1 or more.";
export const AMOUNT_FORMAT = "Enter an amount like 12.50.";
const DATE_NEEDED = "Choose a date.";
export const IN_THE_FUTURE = "The date can’t be in the future.";
const CONDITION_NEEDED = "Choose a condition from the list.";

export const copiesCount = z
  .int(COPIES_NEEDED)
  .min(1, COPIES_NEEDED)
  .max(MOST_COPIES, "Enter 10,000 copies or fewer.");

export const pastDay = z.iso
  .date(DATE_NEEDED)
  .refine((day) => day <= latestDayAnywhere(new Date()), {
    error: IN_THE_FUTURE,
  });

const purchaseDetails = z.object({
  quantity: copiesCount,
  /** Per copy. Null means unknown, and 0 means a gift or a pull. */
  costCents: z
    .int("Enter whole cents, or null if it isn’t known.")
    .min(0, "The price can’t be negative.")
    .max(HIGHEST_AMOUNT_CENTS, "Enter $1,000,000 or less.")
    .nullable(),
  purchasedOn: pastDay,
  condition: z.enum(CARD_CONDITIONS, CONDITION_NEEDED),
}) satisfies z.ZodType<PurchaseDetails>;

export const newPurchase = purchaseDetails.extend({
  printingId: z.string("Choose a card.").min(1, "Choose a card."),
  condition: purchaseDetails.shape.condition.default("near_mint"),
});

export const changedPurchase = purchaseDetails;

export type PurchaseField = keyof PurchaseDetails;
export type PurchaseErrors = Partial<Record<PurchaseField, string>>;

/** The first problem with each field. */
export const errorsIn = (error: z.ZodError): Record<string, string> => {
  const errors: Record<string, string> = {};
  for (const { path, message } of error.issues) {
    errors[String(path[0] ?? "purchase")] ??= message;
  }
  return errors;
};

export const textOf = (form: FormData, name: string) => {
  const value = form.get(name);
  return typeof value === "string" ? value.trim() : "";
};

export const isNegative = (amount: string) => /^\$?\s*[-−]/.test(amount);

type CostAnswer = { costCents: number | null } | { error: string };

const readCost = (form: FormData): CostAnswer => {
  const kind = textOf(form, "costKind");
  if (kind === "free") return { costCents: 0 };
  if (kind === "unknown") return { costCents: null };

  const amount = textOf(form, "costCents");
  // The short form has no choices, so an empty price means unknown there.
  if (!amount) {
    return kind === "paid"
      ? { error: "Enter a price, or choose “I don’t know”." }
      : { costCents: null };
  }
  if (isNegative(amount)) {
    return { error: "The price can’t be negative." };
  }
  const costCents = parseUsd(amount);
  if (costCents === undefined) {
    return {
      error:
        kind === "paid"
          ? AMOUNT_FORMAT
          : "Enter an amount like 12.50, or leave it empty if you don’t know.",
    };
  }
  return { costCents };
};

export const readWholeNumber = (text: string) =>
  /^\d+$/.test(text) ? Number(text) : Number.NaN;

type PurchaseForm =
  | { details: PurchaseDetails; errors?: undefined }
  | { details?: undefined; errors: PurchaseErrors };

/** Checks a form with the same schema as the API. */
export const readPurchaseForm = (form: FormData): PurchaseForm => {
  const cost = readCost(form);
  // The browser knows which day it is for the collector, the server doesn't.
  const today = z.iso.date().safeParse(textOf(form, "today")).data;
  const purchasedOn =
    textOf(form, "purchasedOn") || (form.has("purchasedOn") ? "" : today);

  const result = purchaseDetails.safeParse({
    quantity: readWholeNumber(textOf(form, "quantity")),
    costCents: "error" in cost ? null : cost.costCents,
    purchasedOn,
    condition: textOf(form, "condition") || "near_mint",
  });
  const errors: PurchaseErrors = {
    ...(result.error && errorsIn(result.error)),
    ...("error" in cost && { costCents: cost.error }),
  };
  if (!errors.purchasedOn && today && purchasedOn && purchasedOn > today) {
    errors.purchasedOn = IN_THE_FUTURE;
  }

  return result.success && Object.keys(errors).length === 0
    ? { details: result.data }
    : { errors };
};

type RefusedChange = Exclude<
  PurchaseChange,
  { outcome: "changed" } | { outcome: "missing" }
>;

export const copiesOf = (count: number) =>
  count === 1 ? "1 copy" : `${count} copies`;

/** Why copies already sold stop a change, next to the field that caused it. */
export const errorsFromSales = (change: RefusedChange): PurchaseErrors =>
  change.outcome === "fewer-than-sold"
    ? {
        quantity: `You’ve already sold ${copiesOf(change.soldQuantity)} from this Purchase, so it can’t go below ${change.soldQuantity}.`,
      }
    : {
        purchasedOn: `You sold a copy on ${formatDate(change.firstSoldOn)}, so it can’t be later than that.`,
      };
